document.addEventListener("DOMContentLoaded", async () => {
  const jobList = document.getElementById("publicJobs");
  if (!jobList) return;
  const jobs = [
    { id:"frontend-developer", title:"Frontend Developer", location:"Chennai, India / Hybrid", employmentType:"Full-time", experience:"0–2 years", qualification:"B.E. / B.Tech / related", skills:["HTML/CSS","JavaScript","React","Git"], description:"Build responsive user interfaces and accessible digital experiences alongside design and engineering teams." },
    { id:"data-analyst", title:"Data Analyst", location:"Chennai, India / Hybrid", employmentType:"Full-time", experience:"0–2 years", qualification:"Bachelor's degree", skills:["SQL","Python","Power BI","Excel"], description:"Prepare, analyse and present business data to support clear decisions and useful reporting." },
    { id:"software-developer", title:"Software Developer", location:"Chennai, India / Hybrid", employmentType:"Full-time", experience:"1–3 years", qualification:"B.E. / B.Tech / related", skills:["Programming","Database","API","Git"], description:"Contribute to application development, database integration and software improvements." },
    { id:"software-tester", title:"Software Tester", location:"Chennai, India / Hybrid", employmentType:"Full-time", experience:"0–2 years", qualification:"Bachelor's degree", skills:["Manual QA","Test cases","API testing","Documentation"], description:"Validate product quality through thoughtful test cases, functional checks and clear defect reports." }
  ];
  const escape = value => String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
  jobList.innerHTML = jobs.map(job => `<article class="job-card searchable">
    <div class="job-main">
      <h3>${escape(job.title)}</h3>
      <div class="job-facts">
        <span><b>Location</b> ${escape(job.location)}</span>
        <span><b>Employment</b> ${escape(job.employmentType)}</span>
        <span><b>Experience</b> ${escape(job.experience)}</span>
        <span><b>Qualification</b> ${escape(job.qualification)}</span>
      </div>
      <section class="job-description"><h4>Job Description</h4><p>${escape(job.description)}</p></section>
      <section class="job-skills"><h4>Required Skills</h4><div class="job-tags">${job.skills.map(skill => `<span>${escape(skill)}</span>`).join("")}</div></section>
    </div>
    <a class="button button-primary" href="application.html?positionId=${encodeURIComponent(job.id)}">Apply Now ↗</a>
  </article>`).join("");
});
