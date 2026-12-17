// KOREX shared frontend interactions
document.addEventListener("DOMContentLoaded", () => {
  if (!window.location.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.textContent = isOpen ? "✕" : "☰";
    });
    navLinks.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.textContent = "☰";
    }));
  }

  const searchToggle = document.getElementById("searchToggle");
  const searchPanel = document.getElementById("searchPanel");
  const searchInput = document.getElementById("siteSearch");
  const searchFeedback = document.getElementById("searchFeedback");
  if (searchToggle && searchPanel) {
    searchToggle.addEventListener("click", () => {
      searchPanel.hidden = !searchPanel.hidden;
      if (!searchPanel.hidden && searchInput) searchInput.focus();
    });
  }
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const query = searchInput.value.trim().toLowerCase();
      const items = [...document.querySelectorAll(".searchable")];
      let visible = 0;
      items.forEach(item => {
        const match = !query || item.textContent.toLowerCase().includes(query);
        item.classList.toggle("search-hidden", !match);
        if (match) visible++;
      });
      if (searchFeedback) searchFeedback.textContent = query ? `${visible} matching item(s) on this page.` : "";
    });
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    let isSubmitting = false;
    contactForm.addEventListener("submit", async event => {
      event.preventDefault();
      const msg = document.getElementById("contactMessage");
      const button = contactForm.querySelector("button[type='submit']");
      if (!msg || !button || isSubmitting) return;
      const originalText = button.textContent;
      msg.textContent = "";
      msg.classList.remove("is-error", "is-success");
      isSubmitting = true;
      button.disabled = true;
      button.textContent = "Sending…";
      try {
        const formData = new FormData(contactForm);
        const result = await window.KorexAPI.post("/messages", {
          name: formData.get("name"),
          email: formData.get("email"),
          phone: formData.get("phone"),
          subject: formData.get("subject"),
          message: formData.get("message")
        });
        msg.textContent = result && result.message
          ? result.message
          : "Thank you. Your enquiry has been received.";
        msg.classList.add("is-success");
        contactForm.reset();
      } catch (error) {
        msg.textContent = error && error.message
          ? error.message
          : "Your enquiry could not be sent. Please try again.";
        msg.classList.add("is-error");
      } finally {
        isSubmitting = false;
        button.disabled = false;
        button.textContent = originalText;
      }
    });
  }
});
