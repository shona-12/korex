document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("applicationForm");
  const positionInput = document.getElementById("position");
  const message = document.getElementById("applicationMessage");
  const submitButton = form && form.querySelector("button[type='submit']");
  if (!form || !positionInput || !message || !submitButton) return;
  const rawJobId = new URLSearchParams(window.location.search).get("jobId");
  const jobId = Number(rawJobId);

  if (!rawJobId || !/^[1-9]\d*$/.test(rawJobId) || !Number.isSafeInteger(jobId)) {
    message.textContent = "A valid job opening was not selected. Return to Careers and choose an active position.";
    message.classList.add("is-error");
    submitButton.disabled = true;
    return;
  }

  let jobTitle = "";
  let jobIsVerified = false;
  let isSubmitting = false;
  submitButton.disabled = true;
  message.textContent = "Checking the selected opening…";
  message.classList.remove("is-error", "is-success");

  (async () => {
    try {
      const job = await window.KorexAPI.get(`/careers/${jobId}`);
      if (!job || Number(job.id) !== jobId || typeof job.title !== "string" || !job.title.trim()) {
        throw new Error("The selected opening could not be verified. Return to Careers and choose an active position.");
      }
      jobTitle = job.title;
      positionInput.value = jobTitle;
      jobIsVerified = true;
      message.textContent = "";
    } catch (error) {
      message.textContent = error && error.message
        ? error.message
        : "The selected opening could not be verified. Please try again.";
      message.classList.add("is-error");
    } finally {
      submitButton.disabled = !jobIsVerified;
    }
  })();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!jobIsVerified || isSubmitting) return;
    message.textContent = "";
    message.classList.remove("is-error", "is-success");
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const originalText = submitButton.textContent;
    isSubmitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "Submitting…";
    try {
      const formData = new FormData(form);
      formData.delete("position");
      formData.set("jobId", String(jobId));
      const result = await window.KorexAPI.post("/applications", formData);
      message.textContent = result && result.message
        ? result.message
        : "Application submitted successfully.";
      message.classList.add("is-success");
      form.reset();
      positionInput.value = jobTitle;
    } catch (error) {
      message.textContent = error && error.message
        ? error.message
        : "The application could not be submitted. Please try again.";
      message.classList.add("is-error");
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  });
});
