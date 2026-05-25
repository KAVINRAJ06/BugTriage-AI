let challengeToken = null;
let loginSubmitting = false;
let otpSubmitting = false;

function showAuthError(msg, isError = true) {
  const el = document.getElementById("auth-error");
  el.textContent = msg;
  el.classList.toggle("alert-danger", isError);
  el.classList.toggle("alert-success", !isError);
  el.hidden = false;
}

function clearAuthError() {
  document.getElementById("auth-error").hidden = true;
}

function showOtpStep() {
  document.getElementById("login-form").hidden = true;
  document.getElementById("otp-form").hidden = false;
  document.getElementById("login-otp")?.focus();
}

function showPasswordStep() {
  document.getElementById("login-form").hidden = false;
  document.getElementById("otp-form").hidden = true;
  challengeToken = null;
}

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-login").hidden = btn.dataset.tab !== "login";
    document.getElementById("tab-register").hidden = btn.dataset.tab !== "register";
    clearAuthError();
    showPasswordStep();
  });
});

document.getElementById("btn-back-login")?.addEventListener("click", () => {
  clearAuthError();
  showPasswordStep();
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (loginSubmitting) return;
  loginSubmitting = true;
  clearAuthError();
  const submitBtn = e.target.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  const fd = new FormData(e.target);
  try {
    const data = await api("/auth/sign-in", {
      method: "POST",
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    if (data.flow === "token" && data.access_token) {
      await finishAuthenticatedSession(data.access_token);
      return;
    }
    if (data.flow === "otp" && data.challenge_token) {
      challengeToken = data.challenge_token;
      showOtpStep();
      if (data.dev_otp) {
        showAuthError(`Development OTP: ${data.dev_otp}`, false);
      }
      return;
    }
    showAuthError("Unexpected sign-in response. Try again.");
  } catch (err) {
    showAuthError(err.message);
  } finally {
    loginSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById("otp-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (otpSubmitting) return;
  if (!challengeToken) {
    showAuthError("Session expired. Sign in again to request a new code.");
    return;
  }
  otpSubmitting = true;
  clearAuthError();
  const submitBtn = e.target.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  const otp = String(new FormData(e.target).get("otp") || "").trim();
  try {
    const data = await api("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ challenge_token: challengeToken, otp }),
    });
    await finishAuthenticatedSession(data.access_token);
  } catch (err) {
    showAuthError(err.message);
  } finally {
    otpSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAuthError();
  const fd = new FormData(e.target);
  try {
    const data = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    document.querySelector('[data-tab="login"]')?.click();
    if (data.challenge_token) {
      challengeToken = data.challenge_token;
      showOtpStep();
      showAuthError(
        data.dev_otp
          ? `Account created. Development OTP: ${data.dev_otp}`
          : data.message || "Account created. OTP sent to your email.",
        false
      );
      return;
    }
    showAuthError("Account created. Sign in to continue.", false);
  } catch (err) {
    showAuthError(err.message);
  }
});

async function configureRegisterTab() {
  try {
    const cfg = await fetch(`${API_BASE}/config`).then((r) => r.json());
    const registerTab = document.querySelector('[data-tab="register"]');
    if (!cfg.allow_public_register && registerTab) {
      registerTab.hidden = true;
      document.getElementById("tab-register").innerHTML =
        '<p class="small text-secondary">Public registration is disabled. Contact an administrator for access.</p>';
    }
  } catch {
    /* keep default */
  }
}

(async function initLogin() {
  await configureRegisterTab();
  if (new URLSearchParams(location.search).get("register")) {
    document.querySelector('[data-tab="register"]')?.click();
  }
  if (!getToken()) return;
  try {
    const me = await fetchMe();
    window.location.href = postLoginDestination(me.role, consumeNextUrl());
  } catch {
    setToken(null);
  }
})();
