// Browser-only demo store. It is not a production database or access-control layer.
(function () {
  const DATA_KEY = "korex_demo_data_v1";
  const FILE_DB = "korex_demo_files_v1";
  const FILE_STORE = "files";

  function id(prefix) {
    const uuid = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return `${prefix}-${uuid}`;
  }

  function seedData() {
    const now = new Date().toISOString();
    return {
      services: [
        { id: "service-web-development", title: "Web Development", category: "Digital", shortDescription: "Responsive websites, portals and web applications built for performance, accessibility and growth.", detailedDescription: "We create responsive, secure and maintainable web experiences that make your organisation easier to engage with.", features: ["Responsive, accessible interfaces", "Content-managed websites and portals", "API integrations and performance optimisation"], technologies: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Node.js"], status: "Active", createdAt: now },
        { id: "service-software-development", title: "Software Development", category: "Engineering", shortDescription: "Purpose-built software and connected systems that help teams work more effectively.", detailedDescription: "We turn operational needs into reliable applications, APIs and workflow systems, using maintainable architecture and iterative delivery.", features: ["Custom business applications", "API and system integrations", "Workflow automation and modernisation"], technologies: ["JavaScript", "TypeScript", "Python", "Java", ".NET", "SQL"], status: "Active", createdAt: now },
        { id: "service-mobile-app-development", title: "Mobile App Development", category: "Mobile", shortDescription: "Useful mobile experiences that put your services and workflows in your customers' hands.", detailedDescription: "We design and build mobile applications with intuitive flows, dependable performance and appropriate platform capabilities.", features: ["iOS and Android experiences", "Secure sign-in and API connectivity", "Accessible, device-aware testing"], technologies: ["React Native", "Flutter", "JavaScript", "TypeScript"], status: "Active", createdAt: now },
        { id: "service-data-analytics", title: "Data Analytics", category: "Intelligence", shortDescription: "Transform business data into clear reports, dashboards and decision-ready insights.", detailedDescription: "We help structure, analyse and present data so teams can understand performance and make informed decisions.", features: ["Data preparation and quality checks", "Dashboards and KPI reporting", "Reporting automation and insights"], technologies: ["SQL", "Python", "Power BI", "Tableau"], status: "Active", createdAt: now },
        { id: "service-ai-ml", title: "Artificial Intelligence & Machine Learning", category: "Innovation", shortDescription: "Responsible, fit-for-purpose AI capabilities to augment workflows and uncover patterns.", detailedDescription: "We explore where machine learning and AI can add value, validate feasibility and build capabilities that fit your operations.", features: ["Use-case discovery and feasibility", "Predictive analytics and classification", "Knowledge assistants with human review"], technologies: ["Python", "Machine learning libraries", "Cloud AI services"], status: "Active", createdAt: now },
        { id: "service-cloud-solutions", title: "Cloud Solutions", category: "Cloud", shortDescription: "Cloud architecture, migration and operations designed around reliability and scale.", detailedDescription: "We help organisations plan cloud adoption, modernise workloads and improve how cloud systems are managed.", features: ["Cloud readiness and architecture", "Migration and deployment automation", "Monitoring, resilience and cost visibility"], technologies: ["AWS", "Microsoft Azure", "Google Cloud", "Containers"], status: "Active", createdAt: now },
        { id: "service-ui-ux-design", title: "UI/UX Design", category: "Experience", shortDescription: "Clear, accessible product experiences shaped around the people who use them.", detailedDescription: "We bring research, information architecture and visual design together to make products easier and more satisfying to use.", features: ["User journeys and experience audits", "Wireframes and interactive prototypes", "Accessible design systems and UI"], technologies: ["Figma", "FigJam", "Accessibility guidelines"], status: "Active", createdAt: now },
        { id: "service-software-testing-qa", title: "Software Testing & QA", category: "Quality", shortDescription: "Structured quality practices that help teams ship reliable, confident software.", detailedDescription: "We help teams identify defects early and verify software against functional, usability and reliability expectations.", features: ["Test planning and functional testing", "Automation and regression coverage", "Defect reporting and release checks"], technologies: ["Playwright", "Selenium", "API testing tools", "CI workflows"], status: "Active", createdAt: now }
      ],
      jobs: [
        { id: "job-frontend-developer", title: "Frontend Developer", department: "Engineering", location: "Chennai, India / Hybrid", employmentType: "Full-time", experience: "0–2 years", description: "Build responsive user interfaces and accessible digital experiences alongside design and engineering teams.", skills: ["HTML/CSS", "JavaScript", "React", "Git"], qualification: "B.E. / B.Tech / related", salary: "", deadline: "", status: "ACTIVE", createdAt: now },
        { id: "job-data-analyst", title: "Data Analyst", department: "Data & Insights", location: "Chennai, India / Hybrid", employmentType: "Full-time", experience: "0–2 years", description: "Prepare, analyse and present business data to support clear decisions and useful reporting.", skills: ["SQL", "Python", "Power BI", "Excel"], qualification: "Bachelor's degree", salary: "", deadline: "", status: "ACTIVE", createdAt: now },
        { id: "job-software-developer", title: "Software Developer", department: "Engineering", location: "Chennai, India / Hybrid", employmentType: "Full-time", experience: "1–3 years", description: "Contribute to application development, database integration and software improvements.", skills: ["Programming", "Database", "API", "Git"], qualification: "B.E. / B.Tech / related", salary: "", deadline: "", status: "ACTIVE", createdAt: now },
        { id: "job-software-tester", title: "Software Tester", department: "Quality Engineering", location: "Chennai, India / Hybrid", employmentType: "Full-time", experience: "0–2 years", description: "Validate product quality through thoughtful test cases, functional checks and clear defect reports.", skills: ["Manual QA", "Test cases", "API testing", "Documentation"], qualification: "Bachelor's degree", salary: "", deadline: "", status: "ACTIVE", createdAt: now }
      ],
      applications: [],
      messages: [],
      activities: [{ id: id("activity"), text: "Demo workspace initialised", createdAt: now }],
      settings: { companyName: "KOREX", tagline: "Think beyond limits.", publicEmail: "", publicPhone: "" }
    };
  }

  function saveData(data) {
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch (error) {
      throw new Error(`Could not save demo data in this browser: ${error.message}`);
    }
  }

  function getData() {
    let raw;
    try {
      raw = window.localStorage.getItem(DATA_KEY);
    } catch (error) {
      throw new Error(`Browser storage is unavailable: ${error.message}`);
    }
    if (!raw) {
      const initial = seedData();
      saveData(initial);
      return initial;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch (error) {
      throw new Error(`KOREX demo data could not be read: ${error.message}`);
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("KOREX demo data has an invalid format. Clear the korex_demo_data_v1 browser-storage entry to re-seed the demo.");
    }
    ["services", "jobs", "applications", "messages", "activities"].forEach(key => {
      if (!Array.isArray(data[key])) data[key] = [];
    });
    if (!data.settings || typeof data.settings !== "object") data.settings = seedData().settings;
    return data;
  }

  function openFileDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("This browser does not support local demo file storage (IndexedDB)."));
        return;
      }
      const request = window.indexedDB.open(FILE_DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(FILE_STORE)) request.result.createObjectStore(FILE_STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(`Could not open demo file storage: ${request.error ? request.error.message : "unknown error"}`));
    });
  }

  function saveFile(fileId, file) {
    return openFileDB().then(db => new Promise((resolve, reject) => {
      const transaction = db.transaction(FILE_STORE, "readwrite");
      transaction.objectStore(FILE_STORE).put({ id: fileId, name: file.name, type: file.type || "", size: file.size, blob: file, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => { db.close(); resolve(fileId); };
      transaction.onerror = () => { db.close(); reject(new Error(`Could not save ${file.name}: ${transaction.error ? transaction.error.message : "unknown error"}`)); };
      transaction.onabort = () => { db.close(); reject(new Error(`Saving ${file.name} was cancelled.`)); };
    }));
  }

  function getFile(fileId) {
    return openFileDB().then(db => new Promise((resolve, reject) => {
      const transaction = db.transaction(FILE_STORE, "readonly");
      const request = transaction.objectStore(FILE_STORE).get(fileId);
      request.onsuccess = () => { const result = request.result || null; db.close(); resolve(result); };
      request.onerror = () => { db.close(); reject(new Error(`Could not read the selected demo file: ${request.error ? request.error.message : "unknown error"}`)); };
    }));
  }

  function deleteFile(fileId) {
    return openFileDB().then(db => new Promise((resolve, reject) => {
      const transaction = db.transaction(FILE_STORE, "readwrite");
      transaction.objectStore(FILE_STORE).delete(fileId);
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(new Error(`Could not remove a demo file: ${transaction.error ? transaction.error.message : "unknown error"}`)); };
    }));
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character]));
  }

  function list(value) {
    if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
    return String(value || "").split(/[\n,]/).map(item => item.trim()).filter(Boolean);
  }

  function recordActivity(data, text) {
    data.activities.unshift({ id: id("activity"), text, createdAt: new Date().toISOString() });
    data.activities = data.activities.slice(0, 30);
  }

  window.KorexStore = {
    DATA_KEY,
    id,
    seedData,
    getData,
    saveData,
    saveFile,
    getFile,
    deleteFile,
    escapeHTML,
    list,
    recordActivity
  };
})();
