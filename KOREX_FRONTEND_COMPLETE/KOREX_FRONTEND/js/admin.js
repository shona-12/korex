(function () {
  const api = window.KorexAPI;
  const esc = api.escapeHtml;
  let currentView = "dashboard";

  const endpoints = {
    services: "/admin/services",
    jobs: "/admin/careers",
    applications: "/admin/applications",
    messages: "/admin/messages",
    settings: "/admin/settings"
  };
  const recordEndpoints = {
    service: endpoints.services,
    job: endpoints.jobs,
    application: endpoints.applications,
    message: endpoints.messages
  };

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

  async function initLogin() {
    const form = document.getElementById("adminForm");
    if (!form) return;
    const message = document.getElementById("adminMessage");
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
      button.addEventListener("click", () => {
        currentView = button.dataset.view;
        document.querySelectorAll(".sidebar-link[data-view]").forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        document.getElementById("adminPageTitle").textContent = button.textContent.trim();
        renderView();
      });
    });

    const menuToggle = document.getElementById("adminMenuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () => {
        const sidebar = document.getElementById("adminSidebar");
        const isOpen = sidebar.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
      });
    }
    renderView();
  }

  async function renderView() {
    const workspace = document.getElementById("adminWorkspace");
    workspace.innerHTML = '<p class="empty-state">Loading…</p>';
    try {
      if (currentView === "dashboard") {
        await renderDashboard(workspace);
      } else if (currentView === "settings") {
        await renderSettings(workspace);
      } else {
        await renderCollection(workspace, currentView);
      }
      bindWorkspace(workspace);
    } catch (error) {
      showError(workspace, error);
    }
  }

  async function renderDashboard(workspace) {
    const data = await api.get("/dashboard");
    const recent = (data.recentApplications || []).map(item => [
      esc(item.fullName), esc(item.position), esc(item.status), formatDate(item.applicationDate)
    ]);
    workspace.innerHTML = `
      <div class="overview-grid">
        ${overview("Total Services", data.totalServices)}
        ${overview("Active Jobs", data.activeJobs)}${overview("Inactive Jobs", data.inactiveJobs)}
        ${overview("Total Applications", data.totalApplications)}${overview("New Applications", data.newApplications)}
      </div>
      <section class="admin-panel"><div class="panel-heading"><h2>Recent Applications</h2></div>
        ${table(["Candidate", "Position", "Status", "Date"], recent, "No applications have been received.")}</section>`;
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
            applicationStatus(item), item.resumeId ? `<button class="table-action" data-action="resume" data-id="${item.id}">Download</button>` : "—",
            `<button class="table-action" data-action="details" data-type="application" data-id="${item.id}">View</button> ${deleteAction("application", item.id)}`
          ]),
          "No applications have been received.", items.map(applicationSearch), items.map(item =>
            `data-status="${esc(item.status)}" data-position="${esc(item.position)}" data-qualification="${esc(item.qualification)}" data-date="${esc(item.applicationDate || "")}"`))}`;
      return;
    }
    if (view === "messages") {
      workspace.innerHTML = heading("Contact Messages") + `
        <div class="admin-toolbar"><label>Search messages<input type="search" data-filter placeholder="Name, email, subject or message"></label></div>
        ${table(["Name", "Email", "Subject", "Received", "Status", "Actions"],
          items.map(item => [
            esc(item.name), esc(item.email), esc(item.subject), formatDate(item.receivedAt), esc(item.status),
            `<button class="table-action" data-action="details" data-type="message" data-id="${item.id}">View</button>
             <button class="table-action" data-action="toggle-message" data-id="${item.id}" data-read="${item.status === "Read"}">${item.status === "Read" ? "Mark unread" : "Mark read"}</button>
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

  function bindWorkspace(workspace) {
    const filter = workspace.querySelector("[data-filter]");
    const applicationFilters = workspace.querySelectorAll("[data-filter-position], [data-filter-qualification], [data-filter-status], [data-filter-from], [data-filter-to]");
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
      } else {
        const result = await api.get(endpoints.messages);
        item = (result.items || []).find(entry => String(entry.id) === String(id));
        if (!item) throw new Error("Message not found.");
        if (item.status !== "Read") {
          item = await api.patch(`${endpoints.messages}/${id}`, { isRead: true });
        }
      }
      const title = type === "application" ? item.fullName : item.subject;
      const rows = type === "application"
        ? [["Email", item.email], ["Phone", item.phone], ["Position", item.position], ["Qualification", item.qualification],
          ["College", item.college], ["CGPA / percentage", item.cgpa], ["Graduation year", item.graduationYear],
          ["Address", item.address], ["Status", item.status], ["Applied", formatDate(item.applicationDate)]]
        : [["Name", item.name], ["Email", item.email], ["Phone", item.phone || "—"],
          ["Received", formatDate(item.receivedAt)], ["Message", item.message]];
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

  function overview(label, value) {
    return `<div class="overview-card"><span>${esc(label)}</span><strong>${Number(value) || 0}</strong></div>`;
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
    return `<button class="table-action" data-edit data-type="${type}" data-id="${id}">Edit</button>`;
  }

  function deleteAction(type, id) {
    return `<button class="table-action" data-delete data-type="${type}" data-id="${id}">Delete</button>`;
  }

  function jobStatus(item) {
    return `<select class="status-select" data-job-status="${item.id}">
      <option value="ACTIVE" ${item.status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
      <option value="INACTIVE" ${item.status === "INACTIVE" ? "selected" : ""}>INACTIVE</option></select>`;
  }

  function applicationStatus(item) {
    const options = ["NEW", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW_SCHEDULED", "SELECTED", "REJECTED"];
    return `<select class="status-select" data-application-status="${item.id}">${options.map(value =>
      `<option value="${value}" ${value === item.status ? "selected" : ""}>${value.replace(/_/g, " ")}</option>`).join("")}</select>`;
  }

  function applicationSearch(item) {
    return [item.fullName, item.email, item.position, item.qualification, item.status].join(" ").toLowerCase();
  }

  function filterOptions(items, key) {
    const options = Array.from(new Set(items.map(item => item[key]).filter(Boolean))).sort();
    return `<option value="">All</option>${options.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join("")}`;
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.adminPage === "login") initLogin();
    else if (document.body.dataset.adminPage === "dashboard") initDashboard();
  });
})();
