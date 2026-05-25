const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.apiBase) || "http://127.0.0.1:8000";

const OPS_ROLES = new Set(["admin", "viewer"]);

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

function getUserRole() {
  return localStorage.getItem("user_role");
}

function setUserRole(role) {
  if (role) localStorage.setItem("user_role", role);
  else localStorage.removeItem("user_role");
}

function isOpsRole(role) {
  return OPS_ROLES.has(role);
}

function isAdminRole(role) {
  return role === "admin";
}

function currentPageTarget() {
  let page = window.location.pathname.split("/").pop() || "index.html";
  if (page === "report") page = "report.html";
  if (page === "admin") page = "admin.html";
  if (page === "login") page = "login.html";
  return `${page}${window.location.search}${window.location.hash}`;
}

function isAdminPage() {
  const page = window.location.pathname.split("/").pop() || "";
  return page === "admin.html" || page === "admin";
}

function isSafeNextUrl(next) {
  if (!next || /^https?:\/\//i.test(next) || next.startsWith("//")) return false;
  return true;
}

function consumeNextUrl() {
  const params = new URLSearchParams(location.search);
  const next = params.get("next") || sessionStorage.getItem("post_login_next");
  sessionStorage.removeItem("post_login_next");
  if (!isSafeNextUrl(next)) return null;
  return next;
}

function postLoginDestination(role, nextUrl) {
  const next = isSafeNextUrl(nextUrl) ? nextUrl : null;
  if (isAdminRole(role)) {
    if (next && next.startsWith("admin.html")) return next;
    return "admin.html";
  }
  if (next && !next.startsWith("admin.html")) return next;
  return "report.html";
}

function redirectToLoginWithNext() {
  const here = currentPageTarget();
  if (here.startsWith("login.html")) return;
  const params = new URLSearchParams({ login: "1" });
  if (here && !here.startsWith("login.html")) {
    params.set("next", here);
  }
  window.location.href = `login.html?${params}`;
}

async function finishAuthenticatedSession(accessToken) {
  setToken(accessToken);
  const me = await fetchMe();
  window.location.href = postLoginDestination(me.role, consumeNextUrl());
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (err) {
    throw new Error(`Cannot reach API at ${API_BASE}. Check that the backend is running.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail;
    const msg = typeof detail === "string" ? detail : JSON.stringify(detail) || res.statusText;
    throw new Error(msg);
  }
  return data;
}

async function fetchMe() {
  const me = await api("/auth/me");
  setUserRole(me.role);
  return me;
}

function requireAuth() {
  if (!getToken()) {
    redirectToLoginWithNext();
    return false;
  }
  return true;
}

async function requireReportAuth() {
  if (!requireAuth()) return null;
  try {
    return await fetchMe();
  } catch (err) {
    setToken(null);
    redirectToLoginWithNext();
    throw err;
  }
}

async function requireAdminAuth() {
  if (!requireAuth()) return null;
  try {
    const me = await fetchMe();
    if (!isAdminRole(me.role)) {
      window.location.href = postLoginDestination(me.role);
      return null;
    }
    return me;
  } catch (err) {
    setToken(null);
    redirectToLoginWithNext();
    throw err;
  }
}
