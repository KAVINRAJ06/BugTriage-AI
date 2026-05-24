const TRIAGE_WIDE_KEYS = new Set([
  "one_line_summary",
  "summary",
  "routing_action",
  "description",
]);

const TRIAGE_HIDDEN_KEYS = new Set([
  "explicit_critical_trigger",
  "gatekeeper_active",
  "heuristic_mode",
]);

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function humanizeKey(key) {
  return String(key)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatPercent(value) {
  if (value <= 1) return `${Math.round(value * 100)}%`;
  return `${value}%`;
}

function severityBadge(value) {
  const sev = escapeHtml(value);
  const tone =
    sev === "P0" ? "danger" : sev === "P1" ? "warning" : sev === "P2" ? "info" : "secondary";
  return `<span class="badge text-bg-${tone}">${sev}</span>`;
}

function formatTriageValue(key, value) {
  if (value === null || value === undefined || value === "") {
    return '<span class="text-secondary">—</span>';
  }
  if (typeof value === "boolean") {
    return value
      ? '<span class="badge text-bg-success">Yes</span>'
      : '<span class="badge text-bg-secondary">No</span>';
  }
  if (key === "severity" || key === "suggested_severity") {
    return severityBadge(value);
  }
  if (key === "tags" && Array.isArray(value)) {
    if (!value.length) return '<span class="text-secondary">None</span>';
    return value
      .map((t) => `<span class="badge text-bg-dark border border-secondary me-1">${escapeHtml(t)}</span>`)
      .join("");
  }
  if (typeof value === "number") {
    if (key.includes("confidence") || key.includes("likelihood")) {
      return `<span class="fw-semibold">${formatPercent(value)}</span>`;
    }
    return `<span class="fw-semibold">${escapeHtml(value)}</span>`;
  }
  if (typeof value === "object") {
    return `<code class="small">${escapeHtml(JSON.stringify(value))}</code>`;
  }
  return `<span class="fw-semibold">${escapeHtml(value)}</span>`;
}

function renderTriageOutput(data) {
  if (!data || typeof data !== "object" || !Object.keys(data).length) {
    return '<p class="text-secondary small mb-0">No data available.</p>';
  }

  const rows = [];
  const blocks = [];

  for (const [key, value] of Object.entries(data)) {
    if (TRIAGE_HIDDEN_KEYS.has(key)) continue;
    const wide =
      TRIAGE_WIDE_KEYS.has(key) || (typeof value === "string" && value.length > 72);
    if (wide) {
      blocks.push(`
        <div class="mb-3">
          <div class="text-secondary small text-uppercase fw-semibold mb-1">${escapeHtml(humanizeKey(key))}</div>
          <p class="mb-0">${escapeHtml(String(value))}</p>
        </div>`);
      continue;
    }
    rows.push(`
      <dt class="col-sm-5 text-secondary">${escapeHtml(humanizeKey(key))}</dt>
      <dd class="col-sm-7 mb-2">${formatTriageValue(key, value)}</dd>`);
  }

  const dl =
    rows.length > 0
      ? `<dl class="row mb-0 triage-dl small">${rows.join("")}</dl>`
      : "";

  return `${blocks.join("")}${dl}`;
}

function renderHeuristicOutput(heuristic) {
  return renderTriageOutput(heuristic);
}

function renderLlmOutput(llm) {
  return renderTriageOutput(llm);
}
