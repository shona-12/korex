document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("internshipForm");
  if (!form) return;

  const message = document.getElementById("internshipMessage");
  const submitButton = form.querySelector("button[type='submit']");

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const body = Array.from(formData.entries())
      .map(([key, value]) => `${key.replace(/([A-Z])/g, " $1")}: ${String(value).trim()}`)
      .join("\n");
    const subject = `KOREX Internship Application - ${formData.get("firstName")} ${formData.get("lastName")}`;

    message.textContent = "Opening your email app with the application details. Review and send the draft to complete your application.";
    message.classList.remove("is-error");
    message.classList.add("is-success");
    submitButton.disabled = true;
    window.location.href = `mailto:careers@korex.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.setTimeout(() => { submitButton.disabled = false; }, 1500);
  });
});
