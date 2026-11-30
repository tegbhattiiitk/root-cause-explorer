// Aggregates weekly issue/exposure rows by category and ranks them two
// ways - by raw count (a Pareto view) and by rate per 1,000 events - which
// can and do disagree on which category to investigate first.

export function aggregateByCategory(rows) {
  const byCategory = new Map();
  for (const r of rows) {
    if (!byCategory.has(r.category)) {
      byCategory.set(r.category, { category: r.category, issues: 0, exposure: 0, hypothesisHint: r.hypothesisHint });
    }
    const agg = byCategory.get(r.category);
    agg.issues += r.issues;
    agg.exposure += r.exposure;
  }
  return Array.from(byCategory.values()).map((a) => ({
    ...a,
    ratePer1000: a.exposure > 0 ? Number(((a.issues / a.exposure) * 1000).toFixed(4)) : null,
  }));
}

// Pareto ordering by count, with cumulative share of total issues.
export function paretoByCount(aggregates) {
  const sorted = [...aggregates].sort((a, b) => b.issues - a.issues);
  const total = sorted.reduce((s, a) => s + a.issues, 0);
  let running = 0;
  return sorted.map((a) => {
    running += a.issues;
    return { ...a, shareOfIssues: total > 0 ? Number(((a.issues / total) * 100).toFixed(1)) : 0, cumulativeShare: total > 0 ? Number(((running / total) * 100).toFixed(1)) : 0 };
  });
}

export function rankByRate(aggregates) {
  return [...aggregates]
    .filter((a) => a.ratePer1000 !== null)
    .sort((a, b) => b.ratePer1000 - a.ratePer1000);
}

// Union of the top N by count and top N by rate - the categories that
// deserve a look either because of scale or because of how often it's
// happening relative to how often it even gets the chance to.
export function topInvestigationCandidates(aggregates, topN = 3) {
  const byCount = paretoByCount(aggregates).slice(0, topN);
  const byRate = rankByRate(aggregates).slice(0, topN);
  const seen = new Map();
  for (const a of byCount) seen.set(a.category, { ...a, reasons: ['high volume'] });
  for (const a of byRate) {
    if (seen.has(a.category)) seen.get(a.category).reasons.push('high rate');
    else seen.set(a.category, { ...a, reasons: ['high rate'] });
  }
  return Array.from(seen.values()).map((a) => ({
    category: a.category,
    issues: a.issues,
    exposure: a.exposure,
    ratePer1000: a.ratePer1000,
    reasons: a.reasons,
    hypothesis: `Hypothesis (unverified): ${a.category} issues are elevated because of ${a.hypothesisHint}.`,
    suggestedEvidenceCheck: `Verify by: pulling the error/change logs for "${a.category}" during its highest-count week and checking whether they support or rule out this hypothesis before treating it as a root cause.`,
  }));
}
