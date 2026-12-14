document.addEventListener("DOMContentLoaded", () => {
  const serviceList = document.getElementById("publicServices");
  const detailList = document.getElementById("publicServiceDetails");
  const highlightList = document.getElementById("publicServiceHighlights");

  const services = [
    ["01", "Digital Strategy & Transformation", "cloud", "Align technology investments with business priorities through future-ready digital roadmaps.",
      "Transformation strategy, business process modernization, technology assessment, operating model design, and digital product roadmaps.",
      "Enterprise Architecture, Roadmapping, BPMN, Lean Six Sigma"],
    ["02", "Cloud Services", "cloud", "Modernize infrastructure and applications with secure, scalable cloud platforms.",
      "Cloud advisory, migration, cloud-native development, FinOps, hybrid and multi-cloud operations across AWS, Azure and Google Cloud.",
      "AWS, Microsoft Azure, Google Cloud, Terraform, Kubernetes"],
    ["03", "Custom Software Development", "code", "Build reliable applications engineered around your workflows, users and growth plans.",
      "Web applications, enterprise platforms, API development, microservices, legacy modernization and SaaS product engineering.",
      "Java, Python, Node.js, React, Angular, PostgreSQL"],
    ["04", "Enterprise Applications", "enterprise", "Connect core business functions with integrated systems that improve control and visibility.",
      "ERP and CRM implementation, enterprise integration, workflow automation, application modernization and system consolidation.",
      "SAP, Microsoft Dynamics, Salesforce, MuleSoft, REST APIs"],
    ["05", "Mobile App Development", "mobile", "Create high-quality mobile experiences for customers and distributed workforces.",
      "Native and cross-platform apps, wearable integrations, mobile commerce, secure device management and app modernization.",
      "iOS, Android, React Native, Flutter, Swift, Kotlin"],
    ["06", "Data & Analytics", "data", "Turn fragmented data into trusted insights and measurable operational decisions.",
      "Data engineering, analytics platforms, data warehousing, self-service BI, data governance and real-time reporting.",
      "Microsoft Fabric, Power BI, Tableau, Snowflake, Databricks"],
    ["07", "Artificial Intelligence & Automation", "ai", "Move from AI experiments to secure solutions that improve productivity and customer outcomes.",
      "Generative AI, machine learning, intelligent automation, predictive analytics, conversational AI and responsible AI governance.",
      "TensorFlow, PyTorch, Python, OpenAI, Azure AI"],
    ["08", "Cybersecurity", "security", "Protect applications, identities, infrastructure and data across the complete threat landscape.",
      "Security assessments, zero-trust architecture, identity and access management, SOC operations, incident response and compliance.",
      "Microsoft Defender, SIEM, IAM, SAST, DAST, ISO 27001"],
    ["09", "DevOps & Platform Engineering", "devops", "Establish faster, safer software delivery with automated platforms and measurable reliability.",
      "CI/CD automation, infrastructure as code, container platforms, release management, observability and developer portals.",
      "Docker, Kubernetes, Jenkins, GitHub Actions, Terraform"],
    ["10", "UI/UX & Digital Experience", "design", "Design accessible, consistent and conversion-focused digital experiences.",
      "Experience strategy, user research, journey mapping, information architecture, UI systems, prototypes and usability testing.",
      "Figma, Design Systems, WCAG, Adobe XD, Axure"],
    ["11", "E-Commerce & Digital Commerce", "commerce", "Build scalable commerce ecosystems that unite products, customers and operations.",
      "Commerce platform implementation, D2C experiences, marketplace integrations, payment gateways, personalization and omnichannel operations.",
      "Shopify, Magento, Salesforce Commerce, headless commerce"],
    ["12", "Quality Engineering & Testing", "quality", "Improve release confidence with risk-based, automated and continuous quality practices.",
      "Test strategy, automation, performance and load testing, API testing, accessibility, security testing and quality audits.",
      "Selenium, Playwright, Cypress, JMeter, Postman"],
    ["13", "IT Consulting & Architecture", "consulting", "Make complex technology decisions with independent expertise and a clear execution plan.",
      "Architecture reviews, solution design, vendor selection, technical due diligence, modernization planning and delivery assurance.",
      "TOGAF, AWS, Azure, Google Cloud, enterprise integration"],
    ["14", "Managed IT Services", "managed", "Operate and optimize critical environments with proactive monitoring and dependable support.",
      "24/7 service desk, infrastructure operations, application support, network management, patching and service level management.",
      "Microsoft 365, ITIL, RMM, Monitoring, ServiceNow"],
    ["15", "Business Process & RPA", "automation", "Automate repetitive work and orchestrate processes across people, applications and data.",
      "Process discovery, workflow automation, robotic process automation, intelligent document processing and operational analytics.",
      "UiPath, Power Automate, Automation Anywhere, OCR"]
  ];

  const icons = {
    cloud: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 8.1 5 5 0 0 0 7 18Z"/></svg>`,
    code: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>`,
    enterprise: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5l8-3v19M12 8h8v13M7 7h2M7 11h2M7 15h2M15 12h2M15 16h2"/></svg>`,
    mobile: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>`,
    data: `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v7c0 1.7 3.1 3 7 3s7-1.3 7-3V5M5 12v7c0 1.7 3.1 3 7 3s7-1.3 7-3v-7"/></svg>`,
    ai: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 1v6M14 1v6M10 17v6M14 17v6M1 10h6M1 14h6M17 10h6M17 14h6M10 10h4v4h-4z"/></svg>`,
    security: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg>`,
    devops: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8v5H8zM8 16h8v5H8zM3 10h18v4H3zM12 8v8"/></svg>`,
    design: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4v10l-8 4-8-4V7l8-4Z"/><path d="m4 7 8 4 8-4M12 11v10"/></svg>`,
    commerce: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2 12h10l2-8H6M9 20h.01M17 20h.01"/></svg>`,
    quality: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>`,
    consulting: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2M8 6l4-3 4 6 4-3"/></svg>`,
    managed: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 8h10M7 12h6"/></svg>`,
    automation: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/><circle cx="12" cy="12" r="9"/><path d="m8 8 8 8M16 8l-8 8"/></svg>`
  };

  if (highlightList) {
    highlightList.innerHTML = services.slice(0, 3).map(([number, title, icon, summary]) => `
      <article class="glass-card feature-card">
        <div class="card-icon">${icons[icon]}</div>
        <span class="card-index">${number}</span>
        <h3>${title}</h3>
        <p>${summary}</p>
      </article>
    `).join("");
  }

  if (serviceList) {
    serviceList.innerHTML = services.map(([number, title, icon, summary]) => `
    <article class="enterprise-service-card">
      <div class="enterprise-card-head">
        <div class="service-icon">${icons[icon]}</div>
        <span>${number}</span>
      </div>
      <h2>${title}</h2>
      <p>${summary}</p>
      <a class="text-link" href="#service-${number}">Explore Service <span>↗</span></a>
    </article>
  `).join("");
  }

  if (detailList) {
    detailList.innerHTML = services.map(([number, title, icon, summary, offerings, tech], index) => `
    <article class="enterprise-detail ${index % 2 ? "enterprise-detail-reverse" : ""}" id="service-${number}">
      <div class="detail-copy">
        <span class="eyebrow">${number} / SERVICE CAPABILITY</span>
        <h2>${title}</h2>
        <p class="detail-summary">${summary}</p>
        <h3>Relevant services</h3>
        <p>${offerings}</p>
        <div class="detail-tags">${tech.split(",").map(item => `<span>${item.trim()}</span>`).join("")}</div>
      </div>
      <div class="detail-visual" aria-hidden="true">
        <div class="detail-grid"></div>
        <div class="detail-orbit orbit-a"></div>
        <div class="detail-orbit orbit-b"></div>
        <div class="detail-icon">${icons[icon]}</div>
        <span class="detail-label">Enterprise capability</span>
      </div>
    </article>
  `).join("");
  }

  const hashTarget = document.getElementById(location.hash.slice(1));
  if (hashTarget) requestAnimationFrame(() => hashTarget.scrollIntoView({ behavior: "smooth", block: "start" }));
});
