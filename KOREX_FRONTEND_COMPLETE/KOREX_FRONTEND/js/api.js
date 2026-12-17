(function () {
  const configuredBase = document.querySelector('meta[name="korex-api-base"]');
  const localHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const defaultBase = localHost
    ? `${window.location.protocol}//${window.location.hostname}:5000/api`
    : "http://127.0.0.1:5000/api";
  const baseUrl = (window.KOREX_API_BASE_URL || (configuredBase && configuredBase.content) || defaultBase).replace(/\/+$/, "");
  let csrfToken = "";

  class ApiError extends Error {
    constructor(message, status, payload) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.payload = payload;
    }
  }

  async function request(path, options) {
    const settings = options || {};
    const method = (settings.method || "GET").toUpperCase();
    const headers = new Headers(settings.headers || {});
    let body = settings.body;
    if (body && !(body instanceof FormData) && typeof body !== "string" && !(body instanceof Blob)) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }

    let response;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      response = await fetch(`${baseUrl}/${String(path).replace(/^\/+/, "")}`, {
        ...settings,
        method,
        headers,
        body,
        signal: settings.signal || controller.signal,
        credentials: "include"
      });
    } catch (error) {
      if (error.name === "AbortError") {
        throw new ApiError("The service request timed out. Please try again.", 0, error);
      }
      throw new ApiError("The service is temporarily unavailable.", 0, error);
    } finally {
      window.clearTimeout(timeoutId);
    }

    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) {
      const message = result && (result.error || result.message) ? (result.error || result.message) : `Request failed (${response.status}).`;
      throw new ApiError(message, response.status, result);
    }
    if (result && result.csrf_token) csrfToken = result.csrf_token;
    return result;
  }

  async function download(path, fallbackName) {
    const response = await fetch(`${baseUrl}/${String(path).replace(/^\/+/, "")}`, {
      credentials: "include",
      headers: csrfToken ? { "X-CSRF-Token": csrfToken } : {}
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new ApiError(result.error || `Download failed (${response.status}).`, response.status, result);
    }
    const disposition = response.headers.get("content-disposition") || "";
    const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const plainName = disposition.match(/filename="?([^";]+)"?/i);
    const name = encodedName ? decodeURIComponent(encodedName[1]) : (plainName ? plainName[1] : fallbackName);
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = name || "download";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function setLoading(button, loading, text) {
    if (!button) return;
    if (loading) {
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = text || "Please wait…";
    } else {
      button.disabled = false;
      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character]));
  }

  window.KorexAPI = {
    baseUrl,
    ApiError,
    request,
    get: path => request(path),
    post: (path, body) => request(path, { method: "POST", body }),
    put: (path, body) => request(path, { method: "PUT", body }),
    patch: (path, body) => request(path, { method: "PATCH", body }),
    delete: path => request(path, { method: "DELETE" }),
    download,
    setLoading,
    escapeHtml,
    clearCsrfToken: () => { csrfToken = ""; }
  };
})();
