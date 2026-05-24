let currentUser = null;

function updateReportAuthUi() {
  const signout = document.getElementById("btn-signout");
  if (signout) signout.hidden = false;
}

document.getElementById("btn-signout")?.addEventListener("click", () => {
  setToken(null);
  window.location.href = "login.html";
});

document.getElementById("report-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("form-error");
  errEl.hidden = true;
  const fd = new FormData(e.target);
  const urls = (fd.get("screenshot_urls") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const body = {
    title: fd.get("title"),
    description: fd.get("description"),
    reporter_email: fd.get("reporter_email"),
    screenshot_urls: urls,
  };

  try {
    const data = await api("/report", {
      method: "POST",
      body: JSON.stringify(body),
    });

    document.getElementById("result-placeholder").hidden = true;
    const panel = document.getElementById("result-panel");
    panel.hidden = false;
    document.getElementById("ticket-id").textContent = data.ticket_id;

    const secNote = document.getElementById("security-note");
    secNote.hidden = !data.security_flagged;

    const ft = data.final_triage || {};
    document.getElementById("final-triage").innerHTML = `
      <div class="summary-metric">
        <span>Severity</span>
        <strong>${escapeHtml(ft.severity || "-")}</strong>
      </div>
      <div class="summary-metric">
        <span>Component</span>
        <strong>${escapeHtml(ft.component || "-")}</strong>
      </div>
      <div class="summary-wide">
        <span>Summary</span>
        <p>${escapeHtml(ft.summary || "-")}</p>
      </div>
      <div class="summary-wide">
        <span>Routing</span>
        <p>${escapeHtml(ft.routing_action || "-")}</p>
      </div>
    `;
    document.getElementById("heuristic-out").innerHTML = renderHeuristicOutput(data.heuristic);
    document.getElementById("llm-out").innerHTML = renderLlmOutput(data.llm);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
});

function prefillReporterEmail() {
  const reporterEmail = document.querySelector('[name="reporter_email"]');
  if (reporterEmail && currentUser?.email) {
    reporterEmail.value = currentUser.email;
  }
}

(async function initReport() {
  if (!getToken()) {
    redirectToLoginWithNext();
    return;
  }
  try {
    currentUser = await requireReportAuth();
    if (isAdminRole(currentUser.role)) {
      const dest = postLoginDestination(currentUser.role, consumeNextUrl());
      if (!dest.startsWith("report.html")) {
        window.location.href = dest;
        return;
      }
    }
    updateReportAuthUi();
    prefillReporterEmail();
  } catch {
    setToken(null);
    redirectToLoginWithNext();
  }
})();
