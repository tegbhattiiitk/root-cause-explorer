# Root-Cause Explorer

A local triage tool that ranks issue categories two ways — by raw count and
by rate per 1,000 events — because they routinely disagree about where to
look first, and shows every suggested cause as an unverified hypothesis
with an evidence check, not an asserted root cause.

## Stack

Plain HTML/CSS/JS in the browser, served by a dependency-free Node `http`
server. No model, no paid API. The ranking logic (`lib/rootcause.js`) is a
pure ES module imported unmodified by the UI and the Node test suite.

## Run it

```
node server.js
```

Opens `http://localhost:5055`.

## How it works

Weekly `{category, week, issues, exposure}` rows roll up into per-category
totals. Two independent rankings are computed from the same totals: a
**Pareto-by-count** view (sorted by raw issue count, with cumulative share
of all issues) and a **rate-per-1,000-events** view (`issues / exposure *
1000`). "Top Investigation Candidates" is the union of the top 3 in each
ranking — a category can land there for volume, for rate, or both — and
every candidate gets a hypothesis phrased as unverified plus a concrete
check to verify or rule it out, exportable as CSV.

## Worked example (synthetic)

Five fictional issue categories over 4 weeks:

| Category | Issues | Exposure | Rate / 1,000 |
|---|---|---|---|
| Checkout Timeout | 20 | 10,000 | 2 |
| Search No Results | 15 | 5,000 | 3 |
| Payment Retry Failure | 8 | 100 | **80** |
| Login 2FA Delay | 5 | 2,000 | 2.5 |
| Image Upload Fail | 3 | 800 | 3.75 |

**Checkout Timeout leads on volume** (20 issues, the brief's own example) —
but **Payment Retry Failure leads on rate by a wide margin** (80 per 1,000,
vs. 2 per 1,000 for the volume leader), despite only 8 total issues. A team
that only watches raw counts would never prioritize it; a team that only
watches rate would under-resource the highest-volume problem. The tool
surfaces both.

These are synthetic demo numbers, not real production telemetry.

## Tests

```
node --test
```

6/6 passing, including both acceptance checks (20-in-10,000 leads count;
8-in-100 leads rate, and the two rankings genuinely disagree), a check that
Pareto cumulative share reaches exactly 100%, and that every investigation
candidate carries an "unverified" hypothesis and a "Verify by" check rather
than an asserted cause.

## Scope and limits

Two ranking dimensions only (count, rate); no trend-over-time ranking
(week-over-week acceleration), no statistical significance test on the rate
difference, and no automated root-cause inference — the "hypothesis" text
is a canned, category-specific hint in the fixture, not something the tool
derived from the data. A human still decides which hypothesis to chase and
when to call it verified.

## Project structure

```
index.html, app.js          UI: two bar charts, candidate list, CSV export
lib/rootcause.js              aggregation, Pareto ranking, rate ranking, candidate selection
sample-data/issues.json       20 fictional weekly category rows
server.js                     zero-dependency static file server
test/rootcause.test.js        node:test suite
```

## 60-second interview walkthrough

1. **Show the Pareto view** — Checkout Timeout has the most issues by far.
   Obvious place to start, if you stop there.
2. **Show the rate view** — Payment Retry Failure, with a fraction of the
   volume, has a rate 40x higher than the volume leader. That's a
   fundamentally different signal: something is badly broken for a small
   but real slice of traffic.
3. **Show the hypotheses** — every candidate's cause is labelled
   "unverified" with a specific check to run before anyone treats it as
   confirmed.

The pitch: "where do we investigate" and "what's the biggest number" are
different questions, and a root-cause process that only answers the second
one will miss the problem that's rare but severe.
