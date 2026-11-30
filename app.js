import { aggregateByCategory, paretoByCount, rankByRate, topInvestigationCandidates } from './lib/rootcause.js';

const el = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let state = { candidates: [] };

function renderBars(container, rows, valueKey, maxValue, cls) {
  container.innerHTML = rows
    .map((r) => {
      const widthPct = Math.max((r[valueKey] / maxValue) * 100, 1);
      return `<div class="bar-row">
        <div class="bar-label">${escapeHtml(r.category)}</div>
        <div class="bar-track"><div class="bar-fill ${cls}" style="width:${widthPct}%"></div></div>
        <div class="bar-value">${r[valueKey]}</div>
      </div>`;
    })
    .join('');
}

async function load() {
  const rows = await fetch('sample-data/issues.json').then((r) => r.json());
  const aggregates = aggregateByCategory(rows);
  const byCount = paretoByCount(aggregates);
  const byRate = rankByRate(aggregates);
  const candidates = topInvestigationCandidates(aggregates, 3);
  state.candidates = candidates;

  renderBars(el('countChart'), byCount, 'issues', byCount[0].issues, '');
  renderBars(el('rateChart'), byRate, 'ratePer1000', byRate[0].ratePer1000, 'rate');

  el('candidateList').innerHTML = candidates
    .map(
      (c) => `<div class="candidate">
        <b>${escapeHtml(c.category)}</b>
        <span class="reasons">${c.reasons.map((r) => `<span>${escapeHtml(r)}</span>`).join('')}</span>
        <div class="hyp">${escapeHtml(c.hypothesis)}</div>
        <div class="check">${escapeHtml(c.suggestedEvidenceCheck)}</div>
      </div>`
    )
    .join('');

  el('allRows').innerHTML = byCount
    .map(
      (r) => `<tr><td>${escapeHtml(r.category)}</td><td>${r.issues}</td><td>${r.exposure}</td><td>${r.ratePer1000}</td><td>${r.shareOfIssues}% (cum. ${r.cumulativeShare}%)</td></tr>`
    )
    .join('');
}

function exportCsv() {
  const headers = ['category', 'issues', 'exposure', 'ratePer1000', 'reasons', 'hypothesis', 'suggestedEvidenceCheck'];
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const c of state.candidates) {
    lines.push(headers.map((h) => esc(h === 'reasons' ? c.reasons.join('; ') : c[h])).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'investigation-candidates.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

el('exportBtn').addEventListener('click', exportCsv);
load().catch((err) => {
  el('candidateList').innerHTML = 'Failed to load: ' + escapeHtml(err.message);
});
