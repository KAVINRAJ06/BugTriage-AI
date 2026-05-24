let sortBy = "created_at";
let sortDir = -1;
let selectedId = null;
let currentPage = 1;
let pageSize = 20;
let totalTickets = 0;
let currentUser = null;

document.getElementById("btn-signout").addEventListener("click", () => {
  setToken(null);
  window.location.href = "login.html";
});

document.getElementById("btn-refresh").addEventListener("click", () => {
  loadKpis();
  loadTickets();
});

document.getElementById("filter-status").addEventListener("change", () => {
  currentPage = 1;
  loadTickets();
});

document.getElementById("filter-severity").addEventListener("change", () => {
  currentPage = 1;
  loadTickets();
});

document.getElementById("filter-search").addEventListener("input", debounce(() => {
  currentPage = 1;
  loadTickets();
}, 400));

document.getElementById("btn-prev-page").addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    loadTickets();
  }
});

document.getElementById("btn-next-page").addEventListener("click", () => {
  const maxPage = Math.max(1, Math.ceil(totalTickets / pageSize));
  if (currentPage < maxPage) {
    currentPage += 1;
    loadTickets();
  }
});

document.querySelectorAll("th[data-sort]").forEach((th) => {
  th.style.cursor = "pointer";
  th.addEventListener("click", () => {
    const field = th.dataset.sort;
    if (sortBy === field) sortDir *= -1;
    else {
      sortBy = field;
      sortDir = -1;
    }
    loadTickets();
  });
});

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

function showDashboard() {
  document.getElementById("dashboard-section").hidden = false;
  document.getElementById("btn-signout").hidden = false;
  loadKpis();
  loadTickets();
}

async function loadKpis() {
  try {
    const [volume, severity, sla] = await Promise.all([
      api("/kpis/volume?days=7"),
      api("/kpis/severity"),
      api("/kpis/sla"),
    ]);
    const cards = document.getElementById("kpi-cards");
    const openTotal = severity.total_open || 0;
    const p0sla = sla.P0?.within_sla_percent ?? "-";
    const p1sla = sla.P1?.within_sla_percent ?? "-";
    const todayVol = volume.series?.length ? volume.series[volume.series.length - 1].count : 0;
    const sevBreakdown = severity.open_by_severity || {};
    const sevHtml = ["P0", "P1", "P2", "P3"]
      .map((s) => `<span class="badge severity-chip">${s}: ${sevBreakdown[s] || 0}</span>`)
      .join("");

    cards.innerHTML = `
      <div class="col-sm-6 col-xl-3"><div class="metric-card"><span>Open tickets</span><strong>${openTotal}</strong><div class="mt-2">${sevHtml}</div></div></div>
      <div class="col-sm-6 col-xl-3"><div class="metric-card"><span>Today</span><strong>${todayVol}</strong><small>Latest point in 7-day series</small></div></div>
      <div class="col-sm-6 col-xl-3"><div class="metric-card"><span>P0 SLA</span><strong>${p0sla}%</strong><small>${sla.P0?.breach_count || 0} breach</small></div></div>
      <div class="col-sm-6 col-xl-3"><div class="metric-card"><span>P1 SLA</span><strong>${p1sla}%</strong><small>${sla.P1?.breach_count || 0} breach</small></div></div>
      <div class="col-12"><div class="card app-card p-3"><div class="d-flex justify-content-between align-items-center mb-3"><h2 class="h6 mb-0">Volume, last 7 days</h2><span class="text-secondary small">${volume.days || 7} days</span></div><div id="volume-chart" class="volume-chart"></div></div></div>
    `;

    const chart = document.getElementById("volume-chart");
    const series = volume.series || [];
    const max = Math.max(1, ...series.map((p) => p.count));
    chart.innerHTML = series.length
      ? series
          .map((p) => {
            const h = Math.round((p.count / max) * 72) + 8;
            return `<div class="flex-grow-1 text-center" title="${p.date}: ${p.count}">
              <div class="volume-bar mx-auto" style="height: ${h}px;"></div>
              <div class="small text-secondary mt-1" style="font-size: 0.65rem;">${p.date.slice(5)}</div>
            </div>`;
          })
          .join("")
      : '<span class="text-secondary small">No tickets in range</span>';
  } catch (err) {
    console.error(err);
  }
}

async function loadTickets() {
  const status = document.getElementById("filter-status").value;
  const severity = document.getElementById("filter-severity").value;
  const search = document.getElementById("filter-search").value;
  const params = new URLSearchParams({
    sort_by: sortBy,
    sort_dir: sortDir,
    page: String(currentPage),
    page_size: String(pageSize),
  });
  if (status) params.set("status", status);
  if (severity) params.set("severity", severity);
  if (search) params.set("search", search);

  const data = await api(`/bugs?${params}`);
  totalTickets = data.total;
  const maxPage = Math.max(1, Math.ceil(totalTickets / pageSize));
  document.getElementById("page-info").textContent = `Page ${currentPage} / ${maxPage} (${totalTickets})`;
  document.getElementById("btn-prev-page").disabled = currentPage <= 1;
  document.getElementById("btn-next-page").disabled = currentPage >= maxPage;

  const tbody = document.getElementById("ticket-rows");
  tbody.innerHTML = data.items
    .map(
      (t) => `
    <tr data-id="${t.ticket_id}" class="${t.ticket_id === selectedId ? "table-active" : ""}">
      <td><a href="#" class="link-success fw-semibold">${t.ticket_id}</a></td>
      <td class="small text-secondary">${new Date(t.created_at).toLocaleDateString()}</td>
      <td><span class="badge text-bg-warning">${escapeHtml(t.severity)}</span></td>
      <td><span class="badge text-bg-secondary">${escapeHtml(t.status)}</span></td>
    </tr>`
    )
    .join("");

  tbody.querySelectorAll("tr").forEach((row) => {
    row.addEventListener("click", (e) => {
      e.preventDefault();
      selectedId = row.dataset.id;
      loadTickets();
      loadDetail(selectedId);
    });
  });
}

function renderStatusHistory(history) {
  if (!history?.length) {
    return '<p class="small text-secondary">No status changes yet.</p>';
  }
  return `<ul class="list-unstyled small mb-0">${history
    .slice()
    .reverse()
    .map(
      (e) => `<li class="status-history-item">
        <strong>${escapeHtml(e.status)}</strong>
        <span>${escapeHtml(e.changed_by)} / ${new Date(e.changed_at).toLocaleString()}</span>
        ${e.resolution_note ? `<p>${escapeHtml(e.resolution_note)}</p>` : ""}
      </li>`
    )
    .join("")}</ul>`;
}

async function loadDetail(ticketId) {
  const d = await api(`/bugs/${ticketId}`);
  const panel = document.getElementById("detail-panel");
  const sec = d.security || {};
  const final = d.final_triage || {};
  const canWrite = isAdminRole(currentUser?.role);
  panel.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
      <div>
        <p class="text-success text-uppercase fw-semibold small mb-1">Ticket detail</p>
        <h2 class="h4 mb-1">${d.ticket_id} - ${escapeHtml(d.title)}</h2>
        <p class="small text-secondary mb-0">${escapeHtml(d.reporter_email)} / ${new Date(d.created_at).toLocaleString()}</p>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <span class="badge text-bg-warning">${escapeHtml(final.severity || "-")}</span>
        <span class="badge text-bg-secondary">${escapeHtml(d.status)}</span>
        ${sec.security_flagged ? '<span class="badge text-bg-danger">Security flagged</span>' : ""}
      </div>
    </div>
    <div class="detail-description mb-3">${escapeHtml(d.description)}</div>
    <div class="row g-3 mb-3">
      <div class="col-md-4"><div class="detail-mini"><span>Component</span><strong>${escapeHtml(final.component || "-")}</strong></div></div>
      <div class="col-md-4"><div class="detail-mini"><span>Blast radius</span><strong>${escapeHtml(final.blast_radius || "-")}</strong></div></div>
      <div class="col-md-4"><div class="detail-mini"><span>Duplicate</span><strong>${escapeHtml(final.duplicate_likelihood ?? "-")}</strong></div></div>
    </div>
    <div class="row g-3">
      <div class="col-md-6">
        <div class="triage-card p-3 h-100">
          <h3 class="h6 text-secondary mb-3">Heuristic output</h3>
          ${renderHeuristicOutput(d.heuristic)}
        </div>
      </div>
      <div class="col-md-6">
        <div class="triage-card p-3 h-100">
          <h3 class="h6 text-secondary mb-3">LLM output</h3>
          ${renderLlmOutput(d.llm)}
        </div>
      </div>
    </div>
    <h3 class="h6 mt-3 text-secondary">Final triage</h3>
    <div class="triage-card p-3">${renderTriageOutput(d.final_triage)}</div>
    <h3 class="h6 mt-3">Status history</h3>
    ${renderStatusHistory(d.status_history)}
    <hr class="border-secondary" />
    ${
      canWrite
        ? `<div class="row g-2 align-items-end">
      <div class="col-md-3">
        <label class="form-label small">Status</label>
        <select id="status-select" class="form-select form-select-sm">
          <option value="open">open</option>
          <option value="in_progress">in_progress</option>
          <option value="resolved">resolved</option>
          <option value="closed">closed</option>
        </select>
      </div>
      <div class="col-md-7">
        <label class="form-label small">Resolution note</label>
        <input type="text" id="resolution-note" class="form-control form-control-sm" />
      </div>
      <div class="col-md-2">
        <button class="btn btn-sm btn-success w-100" id="btn-status">Update</button>
      </div>
    </div>`
        : '<p class="small text-secondary">Status updates require admin access.</p>'
    }
    <p class="alert alert-danger py-2 small mt-2" id="detail-error" hidden></p>
  `;
  if (canWrite) {
    document.getElementById("status-select").value = d.status;
    document.getElementById("btn-status").addEventListener("click", async () => {
      try {
        await api(`/bugs/${ticketId}/status`, {
          method: "PATCH",
          body: JSON.stringify({
            status: document.getElementById("status-select").value,
            resolution_note: document.getElementById("resolution-note").value || null,
          }),
        });
        loadTickets();
        loadDetail(ticketId);
        loadKpis();
      } catch (err) {
        const el = document.getElementById("detail-error");
        el.textContent = err.message;
        el.hidden = false;
      }
    });
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

(async function init() {
  if (!getToken()) {
    redirectToLoginWithNext();
    return;
  }
  try {
    currentUser = await requireAdminAuth();
    if (!currentUser) return;
    showDashboard();
  } catch {
    setToken(null);
    redirectToLoginWithNext();
  }
})();
