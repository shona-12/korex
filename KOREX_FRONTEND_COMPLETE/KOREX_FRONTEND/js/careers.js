document.addEventListener("DOMContentLoaded", async () => {
  const jobList = document.getElementById("publicJobs");
  if (!jobList) return;
  const renderMessage = (text, role) => {
    const message = document.createElement("p");
    message.className = "empty-state";
    message.setAttribute("role", role);
    message.textContent = text;
    jobList.replaceChildren(message);
  };

  try {
    const result = await window.KorexAPI.get("/careers");
    if (!result || !Array.isArray(result.items)) {
      throw new Error("The job openings response was invalid. Please try again later.");
    }

    if (result.items.length === 0) {
      renderMessage("There are no active job openings right now. Please check back soon.", "status");
      return;
    }

    const escape = window.KorexAPI.escapeHtml;
    jobList.innerHTML = result.items.map(job => {
      const jobId = Number(job.id);
      if (!Number.isSafeInteger(jobId) || jobId < 1) {
        throw new Error("An opening has an invalid job ID. Please try again later.");
      }

      const facts = [
        ["Department", job.department],
        ["Location", job.location],
        ["Employment", job.employmentType],
        ["Experience", job.experience],
        ["Qualification", job.qualification],
        ["Salary", job.salary]
      ].filter(([, value]) => value != null && String(value).trim())
        .map(([label, value]) => `<span><b>${label}</b> ${escape(value)}</span>`)
        .join("");

      const description = job.description
        ? `<section class="job-description"><h4>Job Description</h4><p>${escape(job.description)}</p></section>`
        : "";
      const skills = Array.isArray(job.skills) ? job.skills.filter(skill => String(skill).trim()) : [];
      const skillsSection = skills.length
        ? `<section class="job-skills"><h4>Required Skills</h4><div class="job-tags">${skills.map(skill => `<span>${escape(skill)}</span>`).join("")}</div></section>`
        : "";

      return `<article class="job-card searchable">
        <div class="job-main">
          <h3>${escape(job.title)}</h3>
          ${facts ? `<div class="job-facts">${facts}</div>` : ""}
          ${description}
          ${skillsSection}
        </div>
        <a class="button button-primary" href="application.html?jobId=${jobId}">Apply Now ↗</a>
      </article>`;
    }).join("");
  } catch (error) {
    renderMessage(
      error && error.message ? error.message : "Could not load job openings. Please try again later.",
      "alert"
    );
  } finally {
    jobList.setAttribute("aria-busy", "false");
  }
});
