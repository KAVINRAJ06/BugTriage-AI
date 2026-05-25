let currentUser = null;
const linkedTicketId = new URLSearchParams(location.search).get("ticket");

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

    renderTicketDetail(data);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
});

function renderTicketDetail(data) {
  document.getElementById("result-placeholder").hidden = true;
  const panel = document.getElementById("result-panel");
  panel.hidden = false;
  document.getElementById("ticket-id").textContent = data.ticket_id;

  const secNote = document.getElementById("security-note");
  secNote.hidden = !(data.security_flagged || data.security?.security_flagged);

  const ft = data.final_triage || {};
  document.getElementById("final-triage").innerHTML = `
    <div class="summary-metric">
      <span>Status</span>
      <strong>${escapeHtml(data.status || "-")}</strong>
    </div>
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
  document.getElementById("heuristic-out").innerHTML = renderHeuristicOutput(data.heuristic || {});
  document.getElementById("llm-out").innerHTML = renderLlmOutput(data.llm || {});
}

function showLinkedTicketError(message) {
  document.getElementById("result-placeholder").hidden = true;
  const panel = document.getElementById("result-panel");
  panel.hidden = false;
  document.getElementById("ticket-id").textContent = linkedTicketId || "Ticket";
  document.getElementById("security-note").hidden = true;
  document.getElementById("final-triage").innerHTML = `
    <div class="summary-wide">
      <span>Unable to open ticket</span>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
  document.getElementById("heuristic-out").innerHTML =
    '<p class="small text-secondary mb-0">No heuristic output available.</p>';
  document.getElementById("llm-out").innerHTML =
    '<p class="small text-secondary mb-0">No LLM output available.</p>';
}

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
    updateReportAuthUi();
    prefillReporterEmail();
    if (linkedTicketId) {
      document.getElementById("report-form").hidden = true;
      try {
        const data = await api(`/report/${encodeURIComponent(linkedTicketId)}`);
        renderTicketDetail(data);
      } catch (err) {
        showLinkedTicketError(err.message);
      }
    }
  } catch (err) {
    setToken(null);
    redirectToLoginWithNext();
  }
})();
