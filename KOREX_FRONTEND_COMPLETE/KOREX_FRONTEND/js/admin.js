(function () {
  const api = window.KorexAPI;
  const esc = api.escapeHtml;
  let currentView = "dashboard";

  const endpoints = {
    services: "/admin/services",
    jobs: "/admin/careers",
    applications: "/admin/applications",
    internshipApplications: "/admin/internship-applications",
    messages: "/admin/messages",
    settings: "/admin/settings"
  };
  const recordEndpoints = {
    service: endpoints.services,
    job: endpoints.jobs,
    application: endpoints.applications,
    message: endpoints.messages
  };
  const viewTitles = {
    dashboard: "Dashboard",
    services: "Services",
    jobs: "Careers / Job Openings",
    applications: "Resumes / Applications",
    internshipApplications: "Internship Applications",
    messages: "Contact Messages",
    settings: "Website Settings"
  };
  let isRefreshing = false;
  let isExporting = false;

  function endpointForRecord(type) {
    const endpoint = recordEndpoints[type];
    if (!endpoint) throw new Error("This record type is not available.");
    return endpoint;
  }

  function setMessage(element, text, isError) {
    if (!element) return;
    element.textContent = text || "";
    element.className = isError ? "form-message is-error" : "form-message";
  }

  function showError(workspace, error) {
    workspace.innerHTML = `<div class="error-panel"><h2>Could not load data</h2><p>${esc(error.message)}</p></div>`;
  }

  function setActionStatus(message, type) {
    const status = document.getElementById("adminActionStatus");
    if (!status) return;
    status.textContent = message || "";
    status.classList.toggle("is-error", type === "error");
    status.classList.toggle("is-warning", type === "warning");
    status.hidden = !message;
  }

  async function initLogin() {
    const form = document.getElementById("adminForm");
    if (!form) return;
    const message = document.getElementById("adminMessage");
    const password = document.getElementById("adminPassword");
    const togglePassword = document.getElementById("togglePassword");
    if (password && togglePassword) {
      togglePassword.addEventListener("click", () => {
        const isVisible = password.type === "password";
        password.type = isVisible ? "text" : "password";
        togglePassword.textContent = isVisible ? "Hide" : "Show";
        togglePassword.setAttribute("aria-label", isVisible ? "Hide password" : "Show password");
        togglePassword.setAttribute("aria-pressed", String(isVisible));
      });
    }
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector("button[type='submit']");
      setMessage(message, "", false);
      api.setLoading(button, true, "Signing in…");
      try {
        await api.post("/auth/login", {
          email: document.getElementById("adminEmail").value.trim(),
          password: document.getElementById("adminPassword").value,
          rememberMe: document.getElementById("rememberMe").checked
        });
        window.location.replace("admin-dashboard.html");
      } catch (error) {
        setMessage(message, error.message, true);
      } finally {
        api.setLoading(button, false);
      }
    });
    try {
      await api.get("/auth/session");
      window.location.replace("admin-dashboard.html");
      return;
    } catch (error) {
      if (error.status !== 401) setMessage(message, error.message, true);
    }
  }

  async function initDashboard() {
    const workspace = document.getElementById("adminWorkspace");
    if (!workspace) return;
    try {
      await api.get("/auth/session");
    } catch (error) {
      if (error.status === 401) {
        window.location.replace("admin.html");
        return;
      }
      showError(workspace, error);
      return;
    }

    document.getElementById("logoutButton").addEventListener("click", async event => {
      const button = event.currentTarget;
      api.setLoading(button, true, "Logging out…");
      try {
        await api.post("/auth/logout", {});
        api.clearCsrfToken();
        window.location.replace("admin.html");
      } catch (error) {
        showError(workspace, error);
        api.setLoading(button, false);
      }
    });

    document.querySelectorAll(".sidebar-link[data-view]").forEach(button => {
      button.addEventListener("click", () => navigateToView(button.dataset.view));
    });

    const menuToggle = document.getElementById("adminMenuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () => {
        const sidebar = document.getElementById("adminSidebar");
        const isOpen = sidebar.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
      });
    }
    const refreshButton = document.getElementById("refreshDashboardButton");
    if (refreshButton) refreshButton.addEventListener("click", refreshCurrentView);
    const exportButton = document.getElementById("exportWorkbookButton");
    if (exportButton) exportButton.addEventListener("click", exportWorkbook);
    updateActiveView();
    renderView();
  }

  function updateActiveView() {
    document.querySelectorAll(".sidebar-link[data-view]").forEach(button => {
      const isActive = button.dataset.view === currentView;
      button.classList.toggle("active", isActive);
      if (isActive) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const pageTitle = document.getElementById("adminPageTitle");
    if (pageTitle) pageTitle.textContent = viewTitles[currentView] || viewTitles.dashboard;
  }

  function navigateToView(view) {
    if (!Object.prototype.hasOwnProperty.call(viewTitles, view)) return;
    currentView = view;
    updateActiveView();
    const sidebar = document.getElementById("adminSidebar");
    const menuToggle = document.getElementById("adminMenuToggle");
    if (sidebar) sidebar.classList.remove("open");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    renderView();
  }

  async function renderView(options) {
    const workspace = document.getElementById("adminWorkspace");
    const filterValues = options && options.preserveFilters ? captureFilterValues(workspace) : null;
    workspace.innerHTML = '<p class="empty-state">Loading…</p>';
    try {
      if (currentView === "dashboard") {
        await renderDashboard(workspace);
      } else if (currentView === "settings") {
        await renderSettings(workspace);
      } else {
        await renderCollection(workspace, currentView);
      }
      bindWorkspace(workspace, filterValues);
      return { ok: true };
    } catch (error) {
      showError(workspace, error);
      return { ok: false, error };
    }
  }

  async function renderDashboard(workspace) {
    const data = await api.get("/dashboard");
    const recent = (data.recentApplications || []).map(item => [
      esc(item.fullName), esc(item.position), esc(item.status), formatDate(item.applicationDate)
    ]);
    const shortcuts = [
      ["services", "Manage Services", "Review and update the services shown on the website."],
      ["jobs", "Job Openings", "Manage career listings and their application status."],
      ["applications", "Job Applications", "Review candidates and download resumes."],
      ["internshipApplications", "Internship Applications", "Review internship submissions and details."],
      ["messages", "Contact Messages", "Search and respond to website enquiries."],
      ["settings", "Website Settings", "Update the website contact and company information."]
    ];
    workspace.innerHTML = `
      <div class="overview-grid">
        ${overview("Total Services", data.totalServices, "services")}
        ${overview("Active Jobs", data.activeJobs, "jobs")}${overview("Inactive Jobs", data.inactiveJobs, "jobs")}
        ${overview("Total Applications", data.totalApplications, "applications")}${overview("New Applications", data.newApplications, "applications")}
      </div>
      <section class="admin-panel wide-panel">
        <div class="panel-heading"><h2>Quick access</h2></div>
        <div class="admin-shortcut-grid">${shortcuts.map(([view, title, description]) =>
          `<button type="button" class="module-shortcut" data-view="${esc(view)}"><strong>${esc(title)}</strong><span>${esc(description)}</span></button>`
        ).join("")}</div>
      </section>
      <section class="admin-panel wide-panel"><div class="panel-heading"><h2>Recent Applications</h2>
        <button type="button" class="table-action" data-view="applications">View all applications</button></div>
        ${table(["Candidate", "Position", "Status", "Date"], recent, "No applications have been received.")}</section>`;
  }

  async function refreshCurrentView() {
    const button = document.getElementById("refreshDashboardButton");
    if (isRefreshing || !button) return;
    isRefreshing = true;
    button.disabled = true;
    button.classList.add("is-loading");
    button.setAttribute("aria-busy", "true");
    setActionStatus("Refreshing dashboard and current module…", "success");
    try {
      if (currentView !== "dashboard") await api.get("/dashboard");
      const result = await renderView({ preserveFilters: true });
      if (!result.ok) throw result.error;
      setActionStatus(`Dashboard and ${viewTitles[currentView]} refreshed.`, "success");
    } catch (error) {
      setActionStatus(`Refresh failed: ${error.message}`, "error");
    } finally {
      isRefreshing = false;
      button.disabled = false;
      button.classList.remove("is-loading");
      button.removeAttribute("aria-busy");
    }
  }

  function getCollection(path) {
    return api.get(path).then(result => {
      if (!result || !Array.isArray(result.items)) {
        throw new Error(`The API response for ${path} did not contain an items list.`);
      }
      return result.items;
    });
  }

  async function getInternshipApplicationsForExport() {
    const summaries = await getCollection(endpoints.internshipApplications);
    const details = [];
    for (let index = 0; index < summaries.length; index += 5) {
      const batch = summaries.slice(index, index + 5);
      const batchDetails = await Promise.all(batch.map(item =>
        api.get(`${endpoints.internshipApplications}/${encodeURIComponent(item.id)}`)
      ));
      details.push(...batchDetails);
    }
    return details;
  }

  function getExportSources() {
    let dashboardPromise;
    const getDashboard = () => {
      if (!dashboardPromise) dashboardPromise = api.get("/dashboard");
      return dashboardPromise;
    };
    return [
      {
        name: "Services",
        load: async () => {
          const records = await getCollection(endpoints.services);
          return {
            columns: [
              ["ID", 10], ["Title", 28], ["Category", 20], ["Status", 14],
              ["Short Description", 40], ["Detailed Description", 55], ["Features", 35],
              ["Technologies", 30], ["Benefits", 40], ["How It Works", 40], ["Examples", 40],
              ["Image", 35], ["Created At (IST)", 24]
            ],
            rows: records.map(item => [
              item.id, item.title, item.category, item.status, item.shortDescription, item.detailedDescription,
              (item.features || []).join(", "), (item.technologies || []).join(", "), item.benefits,
              item.howItWorks, item.examples, item.image, formatDate(item.createdAt)
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Job Openings",
        load: async () => {
          const records = await getCollection(endpoints.jobs);
          return {
            columns: [
              ["ID", 10], ["Title", 28], ["Department", 22], ["Location", 24], ["Employment Type", 20],
              ["Description", 55], ["Qualification", 28], ["Experience", 20], ["Required Skills", 35],
              ["Salary", 18], ["Deadline", 16], ["Status", 14]
            ],
            rows: records.map(item => [
              item.id, item.title, item.department, item.location, item.employmentType, item.description,
              item.qualification, item.experience, (item.skills || []).join(", "), item.salary,
              formatDate(item.deadline), item.status
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Job Applications",
        load: async () => {
          const records = await getCollection(endpoints.applications);
          return {
            columns: [
              ["ID", 10], ["Candidate", 28], ["Email", 32], ["Phone", 20], ["Position", 28],
              ["Job ID", 10], ["College", 30], ["Address", 45], ["Qualification", 24],
              ["CGPA / Percentage", 18], ["Graduation Year", 16], ["Status", 18],
              ["Applied At (IST)", 24], ["Resume Name", 36]
            ],
            rows: records.map(item => [
              item.id, item.fullName, item.email, item.phone, item.position, item.jobId, item.college,
              item.address, item.qualification, item.cgpa, item.graduationYear, item.status,
              formatDate(item.applicationDate), item.resumeName
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Internship Applications",
        load: async () => {
          const records = await getInternshipApplicationsForExport();
          return {
            columns: [
              ["ID", 10], ["First Name", 20], ["Last Name", 20], ["Email", 32], ["Phone", 20],
              ["College", 30], ["Area of Interest", 28], ["Current Year", 18], ["Location", 24],
              ["Technical Skills", 40], ["Previous Experience", 45], ["Availability", 18],
              ["Motivation", 50], ["Status", 18], ["Submitted At (IST)", 24], ["Updated At (IST)", 24]
            ],
            rows: records.map(item => [
              item.id, item.firstName, item.lastName, item.email, item.phone, item.college,
              item.areaOfInterest, item.currentYear, item.location, item.technicalSkills,
              item.previousExperience, item.availability, item.motivation, item.status,
              formatDate(item.applicationDate), formatDate(item.updatedAt)
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Contact Messages",
        load: async () => {
          const records = await getCollection(endpoints.messages);
          return {
            columns: [
              ["ID", 10], ["Name", 28], ["Email", 32], ["Phone", 20], ["Subject", 32],
              ["Message", 60], ["Status", 16], ["Received At (IST)", 24]
            ],
            rows: records.map(item => [
              item.id, item.name, item.email, item.phone, item.subject, item.message,
              item.status, formatDate(item.receivedAt)
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Projects",
        load: async () => {
          const records = await getCollection("/admin/projects");
          return {
            columns: [
              ["ID", 10], ["Title", 28], ["Category", 20], ["Description", 55], ["Technologies", 32],
              ["Project URL", 38], ["Status", 16], ["Files", 45], ["Created At (IST)", 24]
            ],
            rows: records.map(item => [
              item.id, item.title, item.category, item.description, (item.technologies || []).join(", "),
              item.url, item.status, (item.files || []).map(file => file.name).filter(Boolean).join("; "),
              formatDate(item.createdAt)
            ]),
            recordCount: records.length
          };
        }
      },
      {
        name: "Website Settings",
        load: async () => {
          const settings = await api.get(endpoints.settings);
          if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
            throw new Error("The settings API did not return a settings object.");
          }
          const columns = [
            ["Company Name", 28], ["Company Email", 32], ["Contact Number", 20], ["Address", 45],
            ["Logo", 36], ["Website Title", 30], ["Website Description", 55],
            ["Social Media Links", 45], ["Footer Information", 50]
          ];
          const values = [
            settings.companyName, settings.companyEmail, settings.contactNumber, settings.address,
            settings.logo, settings.websiteTitle, settings.websiteDescription,
            settings.socialMediaLinks, settings.footerInformation
          ];
          return {
            columns,
            rows: values.some(value => value != null && value !== "") ? [values] : [],
            recordCount: values.some(value => value != null && value !== "") ? 1 : 0
          };
        }
      },
      {
        name: "Dashboard Summary",
        load: async () => {
          const data = await getDashboard();
          const columns = [
            ["Total Services", 18], ["Total Projects", 18], ["Active Jobs", 16], ["Inactive Jobs", 16],
            ["Total Job Applications", 24], ["New Job Applications", 24]
          ];
          return {
            columns,
            rows: [[
              data.totalServices, data.totalProjects, data.activeJobs, data.inactiveJobs,
              data.totalApplications, data.newApplications
            ]],
            recordCount: 1
          };
        }
      },
      {
        name: "Admin Activity (latest 10)",
        load: async () => {
          const data = await getDashboard();
          if (!Array.isArray(data.recentActivities)) {
            throw new Error("The dashboard API does not provide recent activity records.");
          }
          return {
            columns: [["Action", 34], ["Details", 55], ["Created At (IST)", 24]],
            rows: data.recentActivities.map(item => [
              item.action, item.details, formatDate(item.createdAt)
            ]),
            recordCount: data.recentActivities.length,
            limitation: "The dashboard API exposes only the 10 most recent activities; older history is unavailable."
          };
        }
      }
    ];
  }

  function addExportWorksheet(workbook, name, columns, rows) {
    const worksheet = workbook.addWorksheet(name);
    worksheet.columns = columns.map(([header, width], index) => ({
      header,
      key: `column${index + 1}`,
      width
    }));
    rows.forEach(row => worksheet.addRow(row.map(value => value == null ? "" : value)));
    const header = worksheet.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF071326" } };
    header.alignment = { vertical: "middle", wrapText: true };
    header.height = 24;
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length }
    };
    return worksheet;
  }

  async function exportWorkbook() {
    const button = document.getElementById("exportWorkbookButton");
    if (isExporting || !button) return;
    if (!window.ExcelJS) {
      setActionStatus("Excel export is unavailable because its workbook library did not load.", "error");
      return;
    }
    isExporting = true;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    setActionStatus("Collecting available admin data for Excel export…", "success");
    try {
      const sources = getExportSources();
      const results = await Promise.all(sources.map(async source => {
        try {
          return { name: source.name, data: await source.load() };
        } catch (error) {
          return { name: source.name, error };
        }
      }));
      const workbook = new window.ExcelJS.Workbook();
      workbook.creator = "KOREX Admin";
      workbook.subject = "Administrative data export";
      const report = [];
      results.forEach(result => {
        if (result.error) {
          report.push([result.name, "Not exported", 0, result.error.message]);
          return;
        }
        addExportWorksheet(workbook, result.name, result.data.columns, result.data.rows);
        const detail = result.data.limitation || (result.data.recordCount === 0 ? "No records available." : "All available records included.");
        const status = result.data.limitation ? "Partial" : "Exported";
        report.push([result.name, status, result.data.recordCount, detail]);
      });
      addExportWorksheet(workbook, "Export Report", [
        ["Module", 32], ["Status", 18], ["Records", 12], ["Details", 75]
      ], report);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `korex-admin-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setActionStatus("Excel workbook downloaded.", "success");
    } catch (error) {
      setActionStatus(`Excel export failed: ${error.message}`, "error");
    } finally {
      isExporting = false;
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  async function renderCollection(workspace, view) {
    if (!endpoints[view]) throw new Error("This dashboard section is not available.");
    const data = await api.get(endpoints[view]);
    const items = Array.isArray(data.items) ? data.items : [];
    if (view === "applications") {
      workspace.innerHTML = heading("Resumes / Applications") + `
        <div class="admin-toolbar">
          <label class="admin-search">Search candidates<input type="search" data-filter placeholder="Name, email, position or qualification"></label>
          <label class="filter-label">Position<select data-filter-position>${filterOptions(items, "position")}</select></label>
          <label class="filter-label">Qualification<select data-filter-qualification>${filterOptions(items, "qualification")}</select></label>
          <label class="filter-label">Status<select data-filter-status>${filterOptions(items, "status")}</select></label>
          <label class="filter-label">From<input type="date" data-filter-from></label>
          <label class="filter-label">To<input type="date" data-filter-to></label>
        </div>
        ${table(["Candidate", "Email", "Position", "Applied", "Status", "Resume", "Actions"],
          items.map(item => [
            esc(item.fullName), esc(item.email), esc(item.position), formatDate(item.applicationDate),
            applicationStatus(item), item.resumeId ? `<button class="table-action" data-action="resume" data-id="${esc(item.id)}">Download</button>` : "—",
            `<button class="table-action" data-action="details" data-type="application" data-id="${esc(item.id)}">View</button> ${deleteAction("application", item.id)}`
          ]),
          "No applications have been received.", items.map(applicationSearch), items.map(item =>
            `data-status="${esc(item.status)}" data-position="${esc(item.position)}" data-qualification="${esc(item.qualification)}" data-date="${esc(item.applicationDate || "")}"`))}`;
      return;
    }
    if (view === "internshipApplications") {
      workspace.innerHTML = heading("Internship Applications") + `
        <div class="admin-toolbar">
          <label class="admin-search">Search applicants<input type="search" data-filter placeholder="Name, email, college or area of interest"></label>
          <label class="filter-label">Status<select data-filter-status>${filterOptions(items, "status")}</select></label>
        </div>
        ${table(["Applicant", "Email", "Phone", "College", "Area of Interest", "Status", "Submitted", "Actions"],
          items.map(item => [
            esc(item.fullName), esc(item.email), esc(item.phone || "—"), esc(item.college), esc(item.areaOfInterest),
            internshipApplicationStatus(item), esc(formatDate(item.applicationDate)),
            `<button class="table-action" data-action="details" data-type="internshipApplication" data-id="${esc(item.id)}">Details</button>`
          ]),
          "No internship applications have been received.",
          items.map(item => [
            item.fullName, item.email, item.phone, item.college, item.areaOfInterest, item.currentYear, item.status
          ].join(" ")),
          items.map(item => `data-status="${esc(item.status)}" data-date="${esc(item.applicationDate || "")}"`))}`;
      return;
    }
    if (view === "messages") {
      workspace.innerHTML = heading("Contact Messages") + `
        <div class="admin-toolbar"><label class="admin-search">Search messages<input type="search" data-filter placeholder="Name, email, subject or message"></label></div>
        ${table(["Name", "Email", "Subject", "Received", "Status", "Actions"],
          items.map(item => [
            esc(item.name), esc(item.email), esc(item.subject), formatDate(item.receivedAt), esc(item.status),
            `<button class="table-action" data-action="details" data-type="message" data-id="${esc(item.id)}">View</button>
             <button class="table-action" data-action="toggle-message" data-id="${esc(item.id)}" data-read="${item.status === "Read"}">${item.status === "Read" ? "Mark unread" : "Mark read"}</button>
             ${deleteAction("message", item.id)}`
          ]),
          "No contact messages have been received.", items.map(item => `${item.name} ${item.email} ${item.subject} ${item.message}`))}`;
      return;
    }
    if (view === "services") {
      workspace.innerHTML = heading("Services", "Add Service", "service") + table(
        ["Title", "Category", "Status", "Actions"],
        items.map(item => [
          esc(item.title), esc(item.category), esc(item.status),
          `${editAction("service", item.id)} ${deleteAction("service", item.id)}`
        ]),
        "No services yet.");
      return;
    }
    if (view === "jobs") {
      workspace.innerHTML = heading("Careers / Job Openings", "Add Job", "job") + table(
        ["Title", "Department", "Location", "Status", "Actions"],
        items.map(item => [
          esc(item.title), esc(item.department), esc(item.location), jobStatus(item),
          `${editAction("job", item.id)} ${deleteAction("job", item.id)}`
        ]),
        "No job openings yet.");
    }
  }

  async function renderSettings(workspace) {
    const settings = await api.get(endpoints.settings);
    const fields = [
      field("companyName", "Company name", settings.companyName),
      field("companyEmail", "Company email", settings.companyEmail, "email"),
      field("contactNumber", "Contact number", settings.contactNumber, "tel"),
      field("address", "Address", settings.address, "textarea"),
      field("websiteTitle", "Website title", settings.websiteTitle),
      field("websiteDescription", "Website description", settings.websiteDescription, "textarea"),
      field("socialMediaLinks", "Social media links", settings.socialMediaLinks, "textarea"),
      field("footerInformation", "Footer information", settings.footerInformation, "textarea"),
      '<label>Company logo<input type="file" name="logo" accept="image/png,image/jpeg,image/gif,image/webp"></label>'
    ].join("");
    workspace.innerHTML = `${heading("Website Settings")}<form class="glass-form settings-form" id="settingsForm">
      ${fields}<p class="form-message" data-form-message role="status"></p>
      <button class="button button-primary" type="submit">Save Settings</button></form>`;
  }

  function filterControls(workspace) {
    return workspace.querySelectorAll("[data-filter], [data-filter-position], [data-filter-qualification], [data-filter-status], [data-filter-from], [data-filter-to]");
  }

  function captureFilterValues(workspace) {
    if (!workspace) return [];
    return Array.from(filterControls(workspace), control => control.value);
  }

  function bindWorkspace(workspace, savedFilters) {
    const filter = workspace.querySelector("[data-filter]");
    const applicationFilters = workspace.querySelectorAll("[data-filter-position], [data-filter-qualification], [data-filter-status], [data-filter-from], [data-filter-to]");
    const controls = filterControls(workspace);
    if (savedFilters) {
      controls.forEach((control, index) => {
        if (savedFilters[index] !== undefined) control.value = savedFilters[index];
      });
    }
    const applyFilters = () => {
      const query = filter ? filter.value.trim().toLowerCase() : "";
      const position = workspace.querySelector("[data-filter-position]");
      const qualification = workspace.querySelector("[data-filter-qualification]");
      const status = workspace.querySelector("[data-filter-status]");
      const from = workspace.querySelector("[data-filter-from]");
      const to = workspace.querySelector("[data-filter-to]");
      workspace.querySelectorAll("[data-search-text]").forEach(row => {
        const rowDate = row.dataset.date ? row.dataset.date.slice(0, 10) : "";
        row.hidden = (query && !row.dataset.searchText.includes(query)) ||
          (position && position.value && row.dataset.position !== position.value) ||
          (qualification && qualification.value && row.dataset.qualification !== qualification.value) ||
          (status && status.value && row.dataset.status !== status.value) ||
          (from && from.value && (!rowDate || rowDate < from.value)) ||
          (to && to.value && (!rowDate || rowDate > to.value));
      });
    };
    if (filter) filter.addEventListener("input", applyFilters);
    applicationFilters.forEach(control => control.addEventListener("change", applyFilters));
    applyFilters();

    workspace.querySelectorAll("[data-view]").forEach(button => {
      button.addEventListener("click", () => navigateToView(button.dataset.view));
    });
    workspace.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => openEditor(button.dataset.add)));
    workspace.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", async () => {
      try {
        const result = await api.get(endpointForRecord(button.dataset.type));
        const item = (result.items || []).find(entry => String(entry.id) === button.dataset.id);
        if (!item) throw new Error("The selected record was not found. Refresh and try again.");
        openEditor(button.dataset.type, item);
      } catch (error) {
        showError(workspace, error);
      }
    }));

    workspace.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
      if (!window.confirm("Delete this record? This action cannot be undone.")) return;
      api.setLoading(button, true, "Deleting…");
      try {
        await api.delete(`${endpointForRecord(button.dataset.type)}/${button.dataset.id}`);
        await renderView();
      } catch (error) {
        window.alert(error.message);
        api.setLoading(button, false);
      }
    }));

    workspace.querySelectorAll("[data-job-status]").forEach(select => select.addEventListener("change", async () => {
      try {
        await api.patch(`${endpoints.jobs}/${select.dataset.jobStatus}`, { status: select.value });
        await renderView();
      } catch (error) {
        window.alert(error.message);
        await renderView();
      }
    }));

    workspace.querySelectorAll("[data-application-status]").forEach(select => select.addEventListener("change", async () => {
      try {
        await api.patch(`${endpoints.applications}/${select.dataset.applicationStatus}/status`, { status: select.value });
      } catch (error) {
        window.alert(error.message);
        await renderView();
      }
    }));

    workspace.querySelectorAll("[data-internship-application-status]").forEach(select => select.addEventListener("change", async () => {
      if (select.dataset.updating === "true") return;
      const selectedStatus = select.value;
      select.dataset.updating = "true";
      select.disabled = true;
      try {
        await api.patch(`${endpoints.internshipApplications}/${select.dataset.internshipApplicationStatus}/status`, { status: selectedStatus });
      } catch (error) {
        window.alert(error.message);
      } finally {
        await renderView();
      }
    }));

    workspace.querySelectorAll("[data-action='details']").forEach(button => button.addEventListener("click", () => showDetails(button.dataset.type, button.dataset.id)));
    workspace.querySelectorAll("[data-action='toggle-message']").forEach(button => button.addEventListener("click", async () => {
      api.setLoading(button, true, "Saving…");
      try {
        await api.patch(`${endpoints.messages}/${button.dataset.id}`, { isRead: button.dataset.read !== "true" });
        await renderView();
      } catch (error) {
        window.alert(error.message);
        api.setLoading(button, false);
      }
    }));
    workspace.querySelectorAll("[data-action='resume']").forEach(button => button.addEventListener("click", async () => {
      api.setLoading(button, true, "Downloading…");
      try {
        await api.download(`${endpoints.applications}/${button.dataset.id}/resume`, "resume");
      } catch (error) {
        window.alert(error.message);
      } finally {
        api.setLoading(button, false);
      }
    }));
    const settingsForm = workspace.querySelector("#settingsForm");
    if (settingsForm) {
      settingsForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = settingsForm.querySelector("button[type='submit']");
        const message = settingsForm.querySelector("[data-form-message]");
        api.setLoading(button, true, "Saving…");
        try {
          await api.put(endpoints.settings, new FormData(settingsForm));
          setMessage(message, "Website settings saved.", false);
        } catch (error) {
          setMessage(message, error.message, true);
        } finally {
          api.setLoading(button, false);
        }
      });
    }
  }

  function openEditor(type, item) {
    const dialog = document.getElementById("adminDialog");
    const content = document.getElementById("dialogContent");
    const editing = Boolean(item);
    let fields = "";
    if (type === "service") {
      fields = field("title", "Title", item && item.title) +
        field("category", "Category", item && item.category) +
        field("shortDescription", "Short description", item && item.shortDescription, "textarea") +
        field("detailedDescription", "Detailed description", item && item.detailedDescription, "textarea") +
        field("features", "Features (one per line)", item && (item.features || []).join("\n"), "textarea") +
        field("technologies", "Technologies (one per line)", item && (item.technologies || []).join("\n"), "textarea") +
        field("benefits", "Business benefits", item && item.benefits, "textarea") +
        field("howItWorks", "How it works", item && item.howItWorks, "textarea") +
        field("examples", "Examples", item && item.examples, "textarea") +
        selectField("status", "Status", item && item.status || "Active", ["Active", "Inactive"]) +
        '<label>Service image<input type="file" name="image" accept="image/png,image/jpeg,image/gif,image/webp"></label>';

    } else if (type === "job") {
      fields = field("title", "Title", item && item.title) +
        field("department", "Department", item && item.department) +
        field("location", "Location", item && item.location) +
        field("employmentType", "Employment type", item && item.employmentType) +
        field("experience", "Experience", item && item.experience) +
        field("description", "Job description", item && item.description, "textarea", "Enter the full overview and responsibilities as readable paragraphs.") +
        field("skills", "Required skills (one per line)", item && (item.skills || []).join("\n"), "textarea", "Enter skills only; each line appears as a separate skill tag.") +
        field("qualification", "Qualification", item && item.qualification) +
        field("salary", "Salary", item && item.salary) +
        field("deadline", "Deadline", item && item.deadline, "date") +
        selectField("status", "Status", item && item.status || "ACTIVE", ["ACTIVE", "INACTIVE"]);
    }
    content.innerHTML = `<div class="dialog-heading"><h2 id="dialogTitle">${editing ? "Edit" : "Add"} ${esc(type)}</h2>
      <button type="button" class="dialog-close" data-close aria-label="Close">×</button></div>
      <form class="admin-editor-form" id="recordForm">${fields}
        <p class="form-message" data-form-message role="status"></p>
        <button class="button button-primary" type="submit">${editing ? "Save changes" : "Create"}</button></form>`;
    dialog.showModal();
    content.querySelector("[data-close]").addEventListener("click", () => dialog.close());
    content.querySelector("#recordForm").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button[type='submit']");
      const message = form.querySelector("[data-form-message]");
      const values = new FormData(form);
      api.setLoading(button, true, "Saving…");
      try {
        let body = values;
        if (type === "job") {
          const json = Object.fromEntries(values);
          json.skills = String(json.skills || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean).join(",\n");
          body = json;
        } else if (type === "service") {
          values.set("technologies", String(values.get("technologies") || "").split(/\n|,/).map(value => value.trim()).filter(Boolean).join(",\n"));
        }
        const endpoint = endpointForRecord(type);
        if (editing) await api.put(`${endpoint}/${item.id}`, body);
        else await api.post(endpoint, body);
        dialog.close();
        await renderView();
      } catch (error) {
        setMessage(message, error.message, true);
      } finally {
        api.setLoading(button, false);
      }
    });
  }

  async function showDetails(type, id) {
    const dialog = document.getElementById("adminDialog");
    const content = document.getElementById("dialogContent");
    try {
      let item;
      if (type === "application") {
        item = await api.get(`${endpoints.applications}/${id}`);
      } else if (type === "internshipApplication") {
        item = await api.get(`${endpoints.internshipApplications}/${id}`);
      } else {
        const result = await api.get(endpoints.messages);
        item = (result.items || []).find(entry => String(entry.id) === String(id));
        if (!item) throw new Error("Message not found.");
        if (item.status !== "Read") {
          item = await api.patch(`${endpoints.messages}/${id}`, { isRead: true });
        }
      }
      const title = type === "application" || type === "internshipApplication" ? item.fullName : item.subject;
      let rows;
      if (type === "application") {
        rows = [["Email", item.email], ["Phone", item.phone], ["Position", item.position], ["Qualification", item.qualification],
          ["College", item.college], ["CGPA / percentage", item.cgpa], ["Graduation year", item.graduationYear],
          ["Address", item.address], ["Status", item.status], ["Applied", formatDate(item.applicationDate)]];
      } else if (type === "internshipApplication") {
        rows = [
          ["First name", item.firstName], ["Last name", item.lastName],
          ["Email", item.email], ["Phone", item.phone], ["College", item.college],
          ["Area of interest", item.areaOfInterest], ["Current year", item.currentYear],
          ["Location", item.location], ["Technical skills", item.technicalSkills || "—"],
          ["Previous experience", item.previousExperience || "—"], ["Availability", item.availability],
          ["Motivation", item.motivation || "—"], ["Status", item.status],
          ["Submitted", formatDate(item.applicationDate)], ["Last updated", formatDate(item.updatedAt)]
        ];
      } else {
        rows = [["Name", item.name], ["Email", item.email], ["Phone", item.phone || "—"],
          ["Received", formatDate(item.receivedAt)], ["Message", item.message]];
      }
      content.innerHTML = `<div class="dialog-heading"><h2 id="dialogTitle">${esc(title)}</h2>
        <button type="button" class="dialog-close" data-close aria-label="Close">×</button></div>
        <div class="admin-detail-list">${rows.map(([label, value]) => `<p><strong>${esc(label)}</strong><span>${esc(value)}</span></p>`).join("")}</div>`;
      content.querySelector("[data-close]").addEventListener("click", () => dialog.close());
      dialog.showModal();
      if (type === "message") await renderView();
    } catch (error) {
      content.innerHTML = `<p class="form-message is-error">${esc(error.message)}</p>
        <button type="button" class="button button-outline" data-close>Close</button>`;
      content.querySelector("[data-close]").addEventListener("click", () => dialog.close());
      dialog.showModal();
    }
  }

  function field(name, label, value, type, helpText) {
    const safeValue = esc(value || "");
    const help = helpText ? `<small>${esc(helpText)}</small>` : "";
    if (type === "textarea") return `<label>${esc(label)}<textarea name="${esc(name)}" rows="3">${safeValue}</textarea>${help}</label>`;
    return `<label>${esc(label)}<input name="${esc(name)}" type="${esc(type || "text")}" value="${safeValue}">${help}</label>`;
  }

  function selectField(name, label, value, options) {
    return `<label>${esc(label)}<select name="${esc(name)}">${options.map(option =>
      `<option value="${esc(option)}" ${option === value ? "selected" : ""}>${esc(option)}</option>`).join("")}</select></label>`;
  }

  function overview(label, value, view) {
    return `<button type="button" class="overview-card" data-view="${esc(view)}" aria-label="${esc(label)}: ${Number(value) || 0}. Open ${esc(viewTitles[view])}">
      <span>${esc(label)}</span><strong>${Number(value) || 0}</strong><small>Open ${esc(viewTitles[view])} →</small></button>`;
  }

  function heading(title, button, type) {
    return `<section class="view-heading"><div><h2>${esc(title)}</h2></div>
      ${button ? `<button class="button button-primary" data-add="${esc(type)}">${esc(button)}</button>` : ""}</section>`;
  }

  function table(headers, rows, emptyMessage, searchRows, rowAttributes) {
    const body = rows.length
      ? rows.map((row, index) => `<tr ${searchRows ? `data-search-text="${esc(searchRows[index] || "").toLowerCase()}"` : ""} ${rowAttributes ? rowAttributes[index] : ""}>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${headers.length}">${esc(emptyMessage)}</td></tr>`;
    return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${headers.map(header => `<th>${esc(header)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function editAction(type, id) {
    return `<button class="table-action" data-edit data-type="${esc(type)}" data-id="${esc(id)}">Edit</button>`;
  }

  function deleteAction(type, id) {
    return `<button class="table-action" data-delete data-type="${esc(type)}" data-id="${esc(id)}">Delete</button>`;
  }

  function jobStatus(item) {
    return `<select class="status-select" data-job-status="${esc(item.id)}">
      <option value="ACTIVE" ${item.status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
      <option value="INACTIVE" ${item.status === "INACTIVE" ? "selected" : ""}>INACTIVE</option></select>`;
  }

  function applicationStatus(item) {
    const options = ["NEW", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW_SCHEDULED", "SELECTED", "REJECTED"];
    return `<select class="status-select" data-application-status="${esc(item.id)}">${options.map(value =>
      `<option value="${value}" ${value === item.status ? "selected" : ""}>${value.replace(/_/g, " ")}</option>`).join("")}</select>`;
  }

  function internshipApplicationStatus(item) {
    const options = ["NEW", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW_SCHEDULED", "SELECTED", "REJECTED"];
    return `<select class="status-select" data-internship-application-status="${esc(item.id)}" aria-label="Status for ${esc(item.fullName)}">${options.map(value =>
      `<option value="${value}" ${value === item.status ? "selected" : ""}>${value.replace(/_/g, " ")}</option>`).join("")}</select>`;
  }

  function applicationSearch(item) {
    return [item.fullName, item.email, item.position, item.qualification, item.status].join(" ").toLowerCase();
  }

  function filterOptions(items, key) {
    const options = Array.from(new Set(items.map(item => item[key]).filter(Boolean))).sort();
    return `<option value="">All</option>${options.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join("")}`;
  }

  function parseAdminDate(value) {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const raw = String(value).trim();
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const timestamp = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? `${raw}T00:00:00Z`
      : hasTimezone
        ? raw
        : `${raw.replace(" ", "T")}Z`;
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value) {
    const date = parseAdminDate(value);
    if (!date) return "—";
    const hasTime = /[T ]\d{2}:\d{2}/.test(String(value));
    const options = hasTime
      ? { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }
      : { timeZone: "Asia/Kolkata", dateStyle: "medium" };
    return new Intl.DateTimeFormat("en-IN", options).format(date);
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.adminPage === "login") initLogin();
    else if (document.body.dataset.adminPage === "dashboard") initDashboard();
  });
})();
