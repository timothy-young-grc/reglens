// SPDX-License-Identifier: Apache-2.0
"use strict";

// Deterministic, offline classifier. It reads only the item's title and
// summary, and every conclusion carries the exact text that produced it.

const T = require("../taxonomy");
const { parseDate, daysBetween } = require("../dates");

const NAME = "rules";
const VERSION = require("../../package.json").version;

const URGENCY_ORDER = ["HIGH", "MEDIUM", "LOW", "NONE"];

function findAll(re, text) {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  const g = new RegExp(re.source, flags);
  const out = [];
  let m;
  while ((m = g.exec(text))) {
    out.push({ index: m.index, match: m[0] });
    if (m[0].length === 0) g.lastIndex++;
  }
  return out;
}

// The exact sentence-ish span around a match, taken verbatim from the field.
function quoteAround(text, index, length) {
  let start = Math.max(0, index - 70);
  let end = Math.min(text.length, index + length + 70);
  if (start > 0) { const sp = text.indexOf(" ", start); if (sp !== -1 && sp < index) start = sp + 1; }
  if (end < text.length) { const sp = text.lastIndexOf(" ", end); if (sp > index + length) end = sp; }
  return text.slice(start, end);
}

function scan(signals, item) {
  const hits = [];
  for (const field of ["title", "summary"]) {
    const text = item[field] || "";
    for (const sig of signals) {
      const found = findAll(sig.re, text);
      if (found.length) {
        const f = found[0];
        hits.push({ term: sig.term, weight: sig.weight || 1, field, match: f.match, quote: quoteAround(text, f.index, f.match.length) });
      }
    }
  }
  return hits;
}

function documentType(item) {
  const t = `${item.title} ${item.summary}`;
  const title = item.title || "";
  if (/\b(enforcement actions?|consent order|cease[- ]and[- ]desist|civil money penalt|prohibition order|written agreement)\b/i.test(title)) return "ENFORCEMENT";
  if (item.source === "frb-enforcement") return "ENFORCEMENT";
  if (item.documentType === "RULE" || /\bfinal rules?\b/i.test(title)) return "FINAL_RULE";
  if (/\b(speech|remarks|testimony)\b/i.test(title) || /-speeches$/.test(item.source || "")) return "SPEECH";
  if (item.documentType === "PRORULE" || /\b(proposed rules?|proposal|invites? comment|(requests?|requesting) (for )?(public )?(comment|information)|seeks? (public )?comment|notice of proposed rulemaking|consultation)\b/i.test(title)) return "PROPOSAL";
  if (item.source === "frb-sr-letters" || item.source === "occ-bulletins" || /\b(guidance|bulletin|interagency statement|frequently asked questions|FAQs?|supervisory letter|handbook)\b/i.test(title)) return "GUIDANCE";
  if (/\b(report|survey|study|framework|consultation report)\b/i.test(title)) return "REPORT";
  if (/\bproposed\b/i.test(t) && /\bcomment/i.test(t)) return "PROPOSAL";
  return "ANNOUNCEMENT";
}

const MONTH_DATE = "([A-Z][a-z]{2,8}\\.? \\d{1,2}, \\d{4})";

function findDeadline(item) {
  if (item.commentsCloseOn) return { kind: "comments-close", date: item.commentsCloseOn.slice(0, 10), source: "Federal Register comments_close_on" };
  if (item.effectiveOn) return { kind: "effective", date: item.effectiveOn.slice(0, 10), source: "Federal Register effective_on" };
  const text = item.summary || "";
  let m = new RegExp(`comments?\\b[^.]{0,60}?\\b(?:on or before|by|no later than|due)\\s+${MONTH_DATE}`, "i").exec(text);
  if (m) { const d = parseDate(m[1].replace(".", "")); if (d) return { kind: "comments-close", date: d.slice(0, 10), source: m[0] }; }
  m = new RegExp(`\\beffective\\b[^.]{0,40}?\\b(?:on|as of)\\s+${MONTH_DATE}`, "i").exec(text);
  if (m) { const d = parseDate(m[1].replace(".", "")); if (d) return { kind: "effective", date: d.slice(0, 10), source: m[0] }; }
  return null;
}

function classify(item) {
  const aiHits = scan(T.AI_SIGNALS, item);
  const mrHits = scan(T.MODEL_RISK_SIGNALS, item);

  const scores = {};
  const evidence = [];
  for (const c of T.CATEGORIES) {
    let score = 0;
    for (const h of scan(c.signals, item)) {
      score += h.weight * (h.field === "title" ? 2 : 1);
      evidence.push({ basis: c.key, term: h.term, field: h.field, match: h.match, quote: h.quote });
    }
    if (score > 0) scores[c.key] = score;
  }

  let relevance;
  if (aiHits.length) relevance = "ai";
  else if (mrHits.length) relevance = "model-risk";
  else if (Object.values(scores).some((s) => s >= 6)) relevance = "adjacent";
  else relevance = "out-of-scope";

  for (const h of [...aiHits, ...mrHits]) evidence.unshift({ basis: "RELEVANCE", term: h.term, field: h.field, match: h.match, quote: h.quote });

  const ranked = Object.keys(scores).sort((a, b) => scores[b] - scores[a] || T.CATEGORY_KEYS.indexOf(a) - T.CATEGORY_KEYS.indexOf(b));
  const primary = relevance === "out-of-scope" ? null : ranked[0] || null;
  const secondary = primary ? ranked.slice(1).filter((k) => scores[k] >= 3).slice(0, 3) : [];
  const confidence = !primary ? "none" : scores[primary] >= 6 ? "strong" : "weak";

  const docType = documentType(item);
  const urgency = urgencyFor(relevance, docType);
  const deadline = relevance === "out-of-scope" ? null : findDeadline(item);
  const horizon = horizonFor(urgency, docType, deadline, item.published);

  const kept = primary ? evidence.filter((e) => e.basis === "RELEVANCE" || e.basis === primary || secondary.includes(e.basis)) : evidence.filter((e) => e.basis === "RELEVANCE");
  const genAi = aiHits.some((h) => /generative|large language|LLM|agentic|AI agent|foundation|chatbot|deepfake/i.test(h.term));

  return finalize(item, {
    classifier: `${NAME}@${VERSION}`,
    relevance, primary, secondary, confidence, scores,
    documentType: docType, urgency, horizon, deadline,
    evidence: kept.slice(0, 8),
    scopeNote: genAi ? T.SR26_2.scopeNote : null,
  });
}

function urgencyFor(relevance, docType) {
  if (relevance === "out-of-scope") return "NONE";
  const base = ["ENFORCEMENT", "FINAL_RULE", "GUIDANCE"].includes(docType) ? "HIGH" : ["PROPOSAL", "REPORT"].includes(docType) ? "MEDIUM" : "LOW";
  if (relevance === "adjacent") return base === "HIGH" ? "MEDIUM" : "LOW";
  return base;
}

function horizonFor(urgency, docType, deadline, published) {
  if (urgency === "NONE") return null;
  if (deadline && published) {
    const days = daysBetween(published, `${deadline.date}T00:00:00.000Z`);
    if (days <= 14) return "IMMEDIATE";
    if (days <= 30) return "30_DAYS";
    return "90_DAYS";
  }
  if (["ENFORCEMENT", "FINAL_RULE", "GUIDANCE"].includes(docType)) return urgency === "HIGH" ? "IMMEDIATE" : "30_DAYS";
  if (docType === "PROPOSAL") return "90_DAYS";
  return "WATCH";
}

// Adds what every classifier must produce the same way: references from the
// fixed table, the review step and a plain-language rationale.
function finalize(item, c) {
  const cat = c.primary ? T.category(c.primary) : null;
  const refs = c.primary ? T.referencesFor(c.primary) : { sr26_2: [], fsAiRmf: [] };
  return {
    itemId: item.id,
    ...c,
    references: refs,
    reviewStep: cat ? cat.reviewStep : null,
    rationale: c.rationale || rationale(item, c, cat),
  };
}

function rationale(item, c, cat) {
  if (c.relevance === "out-of-scope") return "No AI, model risk or strong governance terms found in the title or summary.";
  const said = (e) => `"${e.match || e.term}" in the ${e.field}`;
  const rel = c.evidence.filter((e) => e.basis === "RELEVANCE").slice(0, 2).map(said);
  const cats = c.evidence.filter((e) => e.basis === c.primary).slice(0, 2).map(said);
  const parts = [];
  if (rel.length) parts.push(`In scope because of ${rel.join(" and ")}.`);
  else if (c.relevance === "adjacent") parts.push("Adjacent: strong governance terms but no AI or model risk terms.");
  if (cat) parts.push(`Filed under ${cat.label} because of ${cats.join(" and ") || "matching terms"}.`);
  return parts.join(" ");
}

module.exports = { name: NAME, classify, documentType, findDeadline, urgencyFor, horizonFor, finalize, quoteAround, URGENCY_ORDER };
