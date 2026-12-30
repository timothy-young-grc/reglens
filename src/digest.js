// SPDX-License-Identifier: Apache-2.0
"use strict";

// Builds the weekly digest from classified items. The digest is a pure
// function of its inputs: the same classified file and window always give
// the same bytes, and the digest records the hash of what it was built from.

const T = require("./taxonomy");
const { isoWeekRange, dayOnly } = require("./dates");
const { sha256 } = require("./normalize");
const { stableStringify } = require("./stable-json");

const VERSION = require("../package.json").version;
const URGENCY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2, NONE: 3 };
const RELEVANCE_RANK = { ai: 0, "model-risk": 1, adjacent: 2, "out-of-scope": 3 };

function windowFrom({ week, since, until }) {
  if (week) {
    const r = isoWeekRange(week);
    if (!r) throw new Error(`Invalid ISO week: ${week} (expected e.g. 2026-W51)`);
    return { label: week, ...r };
  }
  if (since && until) {
    const s = new Date(`${since}T00:00:00Z`); const u = new Date(`${until}T00:00:00Z`);
    if (isNaN(s) || isNaN(u) || u <= s) throw new Error("--since and --until must be dates with since < until");
    return { label: `${since} to ${until}`, start: s.toISOString(), end: u.toISOString() };
  }
  throw new Error("A digest needs --week or both --since and --until");
}

function compareItems(a, b) {
  const ca = a.classification, cb = b.classification;
  return (URGENCY_RANK[ca.urgency] - URGENCY_RANK[cb.urgency])
    || (RELEVANCE_RANK[ca.relevance] - RELEVANCE_RANK[cb.relevance])
    || ((b.published || "").localeCompare(a.published || ""))
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function buildDigest(classified, opts) {
  const win = windowFrom(opts);
  const inputHash = sha256(stableStringify(classified));
  const inWindow = classified.items.filter((it) => it.published && it.published >= win.start && it.published < win.end);
  const undated = classified.items.filter((it) => !it.published).length;

  const relevant = inWindow.filter((it) => ["ai", "model-risk"].includes(it.classification.relevance)).sort(compareItems);
  const adjacent = inWindow.filter((it) => it.classification.relevance === "adjacent").sort(compareItems);
  const top = relevant.slice(0, opts.top || 5);

  const watch = inWindow
    .filter((it) => it.classification.relevance !== "out-of-scope" && (it.classification.deadline || ["PROPOSAL", "SPEECH"].includes(it.classification.documentType)))
    .filter((it) => !top.includes(it) || it.classification.deadline)
    .sort((a, b) => ((a.classification.deadline || {}).date || "9999").localeCompare((b.classification.deadline || {}).date || "9999") || compareItems(a, b))
    .slice(0, 6);

  const steps = [];
  for (const it of top) {
    const s = it.classification.reviewStep;
    if (s && !steps.some((x) => x.step === s)) steps.push({ step: s, because: it.title, category: it.classification.primary });
  }

  const sources = classified.snapshot.sources.map((s) => ({
    id: s.id, agency: s.agency, ok: s.ok, error: s.error,
    itemsInWindow: inWindow.filter((it) => it.source === s.id || (it.alsoIn || []).includes(s.id)).length,
  }));

  const byCategory = {};
  for (const it of relevant) {
    const k = it.classification.primary;
    if (k) byCategory[k] = (byCategory[k] || 0) + 1;
  }

  return {
    schema: "reglens.digest/1",
    engine: VERSION,
    window: win,
    builtFrom: { classifiedSha256: inputHash, fetchedAt: classified.snapshot.fetchedAt, classifier: classified.classifier },
    counts: {
      inWindow: inWindow.length, relevant: relevant.length, adjacent: adjacent.length,
      outOfScope: inWindow.length - relevant.length - adjacent.length, undatedExcluded: undated,
      sourcesOk: sources.filter((s) => s.ok).length, sourcesFailed: sources.filter((s) => !s.ok).length,
    },
    brief: brief(win, inWindow, relevant, top, sources),
    top: top.map(view),
    reviewSteps: steps.slice(0, 3),
    watch: watch.map(view),
    alsoNoted: adjacent.filter((it) => !watch.includes(it)).slice(0, 10).map((it) => ({ title: it.title, url: it.url, agency: it.agency, published: dayOnly(it.published), category: it.classification.primary })),
    byCategory,
    sources,
    note: opts.note || null,
    frameworks: {
      sr26_2: { id: T.SR26_2.id, title: T.SR26_2.title, issued: T.SR26_2.issued, url: T.SR26_2.url, scopeNote: T.SR26_2.scopeNote },
      fsAiRmf: { id: T.FS_AI_RMF.id, title: T.FS_AI_RMF.title, url: T.FS_AI_RMF.url },
    },
  };
}

function view(it) {
  const c = it.classification;
  return {
    id: it.id, title: it.title, url: it.url, agency: it.agency, source: it.source, published: dayOnly(it.published),
    relevance: c.relevance, category: c.primary, categoryLabel: c.primary ? T.category(c.primary).label : null,
    secondary: c.secondary, documentType: c.documentType, urgency: c.urgency, horizon: c.horizon, deadline: c.deadline,
    rationale: c.rationale, references: c.references, scopeNote: c.scopeNote,
    evidence: groupEvidence(it, c.evidence).slice(0, 3),
    classifier: c.classifier,
  };
}

// Evidence for display: one entry per field. A title is short, so it is
// shown whole; summary quotes are kept separately. Each entry lists the exact
// words that matched.
function groupEvidence(item, evidence) {
  const out = [];
  for (const e of evidence) {
    const quote = e.field === "title" ? item.title : e.quote;
    let g = out.find((x) => x.field === e.field && x.quote === quote);
    if (!g) { g = { field: e.field, quote, matched: [] }; out.push(g); }
    const m = e.match || e.term;
    if (m && !g.matched.includes(m)) g.matched.push(m);
  }
  return out;
}

function brief(win, inWindow, relevant, top, sources) {
  const failed = sources.filter((s) => !s.ok);
  if (sources.length && failed.length === sources.length) return "No source could be read, so this digest has no content. See Coverage for the errors.";
  const parts = [];
  parts.push(`${inWindow.length} publications in this window from ${sources.filter((s) => s.ok).length} of ${sources.length} sources read; ${relevant.length} concern AI or model risk.`);
  if (top[0]) parts.push(`Highest priority: ${top[0].title} (${top[0].agency}, ${dayOnly(top[0].published)}), rated ${top[0].classification.urgency.toLowerCase()}.`);
  else parts.push("No publication in this window concerned AI or model risk.");
  if (failed.length) parts.push(`${failed.length} source${failed.length > 1 ? "s" : ""} could not be read (${failed.map((s) => s.id).join(", ")}), so this digest may be incomplete.`);
  return parts.join(" ");
}

module.exports = { buildDigest, windowFrom, compareItems };
