document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("internshipForm");
  if (!form) return;

  const message = document.getElementById("internshipMessage");
  const submitButton = form.querySelector("button[type='submit']");
  let isSubmitting = false;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (isSubmitting || !form.reportValidity()) return;

    const formData = new FormData(form);
    const text = name => String(formData.get(name) || "").trim();
    const application = {
      firstName: text("firstName"),
      lastName: text("lastName"),
      email: text("email"),
      phone: text("phone"),
      college: text("college"),
      areaOfInterest: text("areaOfInterest"),
      currentYear: text("currentYear"),
      location: text("location"),
      technicalSkills: text("technicalSkills"),
      previousExperience: text("previousExperience"),
      availability: text("availability"),
      motivation: text("motivation")
    };
    const originalText = submitButton.textContent;
    isSubmitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "Sending...";
    message.textContent = "";
    message.classList.remove("is-error", "is-success");

    try {
      const result = await window.KorexAPI.post("/internship-applications", application);
      if (!result || !result.message || !result.applicationId) {
        throw new Error("The server did not confirm your application. Please try again.");
      }
      form.reset();
      message.textContent = result.message;
      message.classList.add("is-success");
    } catch (error) {
      const fieldErrors = error && error.payload && error.payload.fields;
      const details = fieldErrors && typeof fieldErrors === "object"
        ? Object.entries(fieldErrors).map(([field, detail]) => `${field}: ${detail}`).join(" ")
        : "";
      message.textContent = [
        error && error.message ? error.message : "Your application could not be submitted. Please try again.",
        details
      ].filter(Boolean).join(" ");
      message.classList.add("is-error");
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  });
});
