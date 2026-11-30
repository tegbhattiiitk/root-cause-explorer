import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { aggregateByCategory, paretoByCount, rankByRate, topInvestigationCandidates } from '../lib/rootcause.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function loadRows() {
  return JSON.parse(readFileSync(path.join(root, 'sample-data', 'issues.json'), 'utf8'));
}

test('weekly rows roll up to the exact acceptance-check totals', () => {
  const aggregates = aggregateByCategory(loadRows());
  const checkout = aggregates.find((a) => a.category === 'Checkout Timeout');
  const payment = aggregates.find((a) => a.category === 'Payment Retry Failure');
  assert.equal(checkout.issues, 20);
  assert.equal(checkout.exposure, 10000);
  assert.equal(payment.issues, 8);
  assert.equal(payment.exposure, 100);
});

test('acceptance check: 20-in-10,000 leads the Pareto (count) ranking', () => {
  const aggregates = aggregateByCategory(loadRows());
  const pareto = paretoByCount(aggregates);
  assert.equal(pareto[0].category, 'Checkout Timeout');
  assert.equal(pareto[0].issues, 20);
});

test('acceptance check: 8-in-100 leads the rate-per-1,000 ranking despite far lower volume', () => {
  const aggregates = aggregateByCategory(loadRows());
  const byRate = rankByRate(aggregates);
  assert.equal(byRate[0].category, 'Payment Retry Failure');
  assert.equal(byRate[0].ratePer1000, 80);
  // Confirms the two rankings genuinely disagree, which is the whole point.
  const byCount = paretoByCount(aggregates);
  assert.notEqual(byCount[0].category, byRate[0].category);
});

test('Pareto cumulative share reaches 100% and is non-decreasing', () => {
  const aggregates = aggregateByCategory(loadRows());
  const pareto = paretoByCount(aggregates);
  assert.equal(pareto[pareto.length - 1].cumulativeShare, 100);
  for (let i = 1; i < pareto.length; i += 1) {
    assert.ok(pareto[i].cumulativeShare >= pareto[i - 1].cumulativeShare);
  }
});

test('top investigation candidates include both the volume leader and the rate leader, each with an unverified hypothesis', () => {
  const aggregates = aggregateByCategory(loadRows());
  const candidates = topInvestigationCandidates(aggregates, 3);
  const checkout = candidates.find((c) => c.category === 'Checkout Timeout');
  const payment = candidates.find((c) => c.category === 'Payment Retry Failure');
  assert.ok(checkout.reasons.includes('high volume'));
  assert.ok(payment.reasons.includes('high rate'));
  for (const c of candidates) {
    assert.match(c.hypothesis, /Hypothesis \(unverified\)/);
    assert.match(c.suggestedEvidenceCheck, /Verify by/);
  }
});

test('a category appearing in both top-N lists is listed once with both reasons', () => {
  const aggregates = [
    { category: 'Only One', issues: 50, exposure: 100, ratePer1000: 500, hypothesisHint: 'everything' },
    { category: 'Other A', issues: 10, exposure: 10000, ratePer1000: 1, hypothesisHint: 'x' },
    { category: 'Other B', issues: 5, exposure: 10000, ratePer1000: 0.5, hypothesisHint: 'y' },
  ];
  const candidates = topInvestigationCandidates(aggregates, 1);
  assert.equal(candidates.length, 1);
  assert.deepEqual(candidates[0].reasons.sort(), ['high rate', 'high volume']);
});
