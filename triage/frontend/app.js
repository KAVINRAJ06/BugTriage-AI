const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.apiBase) || "http://127.0.0.1:8000";

const modal = document.getElementById("auth-modal");
const panels = {
  register: document.getElementById("panel-register"),
  login: document.getElementById("panel-login"),
  otp: document.getElementById("panel-otp"),
  success: document.getElementById("panel-success"),
};

let challengeToken = null;
let loginSubmitting = false;
let otpSubmitting = false;

function showPanel(name) {
  Object.values(panels).forEach((p) => (p.hidden = true));
  panels[name].hidden = false;
  modal.hidden = false;
}

function closeModal() {
  modal.hidden = true;
}

function showError(el, message) {
  el.textContent = message;
  el.hidden = false;
}

function clearErrors() {
  document.querySelectorAll(".form-error").forEach((el) => {
    el.hidden = true;
    el.textContent = "";
  });
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || (typeof data.detail === "object" ? data.detail[0]?.msg : null) || res.statusText);
  }
  return data;
}

function getToken() {
  return localStorage.getItem("access_token");
}

function setToken(token) {
  if (token) localStorage.setItem("access_token", token);
  else {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
  }
}

function setUserRole(role) {
  if (role) localStorage.setItem("user_role", role);
  else localStorage.removeItem("user_role");
}

function homeDestination(role) {
  return role === "admin" ? "admin.html" : "report.html";
}

async function checkSession() {
  const token = getToken();
  if (!token) return;
  try {
    const user = await api("/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    setUserRole(user.role);
    document.getElementById("success-email").textContent = user.email;
    showPanel("success");
    modal.hidden = false;
  } catch {
    setToken(null);
  }
}

document.querySelectorAll("[data-open]").forEach((btn) => {
  btn.addEventListener("click", () => {
    clearErrors();
    showPanel(btn.dataset.open);
  });
});

document.getElementById("modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

document.getElementById("form-register").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearErrors();
  const fd = new FormData(e.target);
  try {
    await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    e.target.reset();
    showPanel("login");
  } catch (err) {
    showError(document.getElementById("register-error"), err.message);
  }
});

document.getElementById("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (loginSubmitting) return;
  loginSubmitting = true;
  clearErrors();
  const submitBtn = e.target.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  const fd = new FormData(e.target);
  try {
    const data = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    challengeToken = data.challenge_token;
    showPanel("otp");
    document.getElementById("home-otp")?.focus();
  } catch (err) {
    showError(document.getElementById("login-error"), err.message);
  } finally {
    loginSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById("form-otp").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (otpSubmitting) return;
  if (!challengeToken) {
    showError(document.getElementById("otp-error"), "Session expired. Sign in again to request a new code.");
    return;
  }
  otpSubmitting = true;
  clearErrors();
  const submitBtn = e.target.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  const otp = String(new FormData(e.target).get("otp") || "").trim();
  try {
    const data = await api("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ challenge_token: challengeToken, otp }),
    });
    setToken(data.access_token);
    challengeToken = null;
    e.target.reset();
    const user = await api("/auth/me", {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    setUserRole(user.role);
    window.location.href = homeDestination(user.role);
  } catch (err) {
    showError(document.getElementById("otp-error"), err.message);
  } finally {
    otpSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById("btn-signout").addEventListener("click", () => {
  setToken(null);
  challengeToken = null;
  closeModal();
});

checkSession();
