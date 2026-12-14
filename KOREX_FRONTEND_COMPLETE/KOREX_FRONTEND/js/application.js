document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("applicationForm");
  const positionInput = document.getElementById("position");
  const message = document.getElementById("applicationMessage");
  const submitButton = form && form.querySelector("button[type='submit']");
  if (!form || !positionInput || !message || !submitButton) return;
  const jobId = new URLSearchParams(window.location.search).get("positionId");

  if (!jobId) {
    message.textContent = "This opening is unavailable. Return to Careers to choose an active position.";
    message.classList.add("is-error");
    submitButton.disabled = true;
    return;
  }

  const jobs = {
    "frontend-developer": "Frontend Developer",
    "data-analyst": "Data Analyst",
    "software-developer": "Software Developer",
    "software-tester": "Software Tester"
  };
  if (!jobs[jobId]) {
    message.textContent = "This opening is unavailable. Return to Careers to choose an active position.";
    message.classList.add("is-error");
    submitButton.disabled = true;
    return;
  }
  positionInput.value = jobs[jobId];

  form.addEventListener("submit", async event => {
    event.preventDefault();
    message.textContent = "";
    message.classList.remove("is-error", "is-success");
    const originalText = submitButton.textContent;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    try {
      submitButton.disabled = true;
      submitButton.textContent = "Submitting…";
      message.textContent = "Thank you. Your application has been received.";
      message.classList.add("is-success");
      form.reset();
      positionInput.value = jobs[jobId];
    } catch (error) {
      message.textContent = "The application could not be submitted.";
      message.classList.add("is-error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  });
});
