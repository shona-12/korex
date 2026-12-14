document.addEventListener("DOMContentLoaded", () => {
  const email = document.getElementById("resetEmail");
  const send = document.getElementById("sendOtp");
  const emailStep = document.getElementById("emailStep");
  const otpStep = document.getElementById("otpStep");
  const otp = document.getElementById("otpInput");
  const verify = document.getElementById("verifyOtp");
  const resend = document.getElementById("resendOtp");
  const passwordStep = document.getElementById("newPasswordStep");
  const message = document.getElementById("resetMessage");
  const escape = window.KorexAPI.escapeHtml;
  if (!email || !send || !emailStep || !otpStep || !otp || !verify || !resend || !passwordStep || !message) return;

  const requestOtp = async button => {
    window.KorexAPI.setLoading(button, true, "Sending…");
    try {
      const result = await window.KorexAPI.post("/auth/forgot-password/request", { email: email.value.trim() });
      message.textContent = result.message;
      message.className = "form-message";
      emailStep.hidden = true;
      otpStep.hidden = false;
    } catch (error) {
      message.textContent = escape(error.message);
      message.className = "form-message is-error";
    } finally {
      window.KorexAPI.setLoading(button, false);
    }
  };

  send.addEventListener("click", () => requestOtp(send));
  resend.addEventListener("click", () => requestOtp(resend));
  verify.addEventListener("click", async () => {
    window.KorexAPI.setLoading(verify, true, "Verifying…");
    try {
      await window.KorexAPI.post("/auth/forgot-password/verify", { email: email.value.trim(), otp: otp.value.trim() });
      otpStep.hidden = true;
      passwordStep.hidden = false;
      message.textContent = "";
    } catch (error) {
      message.textContent = escape(error.message);
      message.className = "form-message is-error";
    } finally {
      window.KorexAPI.setLoading(verify, false);
    }
  });

  passwordStep.addEventListener("submit", async event => {
    event.preventDefault();
    const passwordButton = passwordStep.querySelector("button[type='submit']");
    const password = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const passwordMessage = document.getElementById("passwordMessage");
    passwordMessage.textContent = "";
    passwordMessage.className = "form-message";
    window.KorexAPI.setLoading(passwordButton, true, "Updating…");
    try {
      const result = await window.KorexAPI.post("/auth/forgot-password/reset", { password, confirmPassword });
      passwordStep.hidden = true;
      message.textContent = result.message;
      message.className = "form-message is-success";
      setTimeout(() => { window.location.href = "admin.html"; }, 1500);
    } catch (error) {
      passwordMessage.textContent = escape(error.message);
      passwordMessage.className = "form-message is-error";
    } finally {
      window.KorexAPI.setLoading(passwordButton, false);
    }
  });
});
