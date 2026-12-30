// SPDX-License-Identifier: Apache-2.0
"use strict";

// Generates docs/taxonomy.md and docs/sources.md from the code, so the
// documentation cannot drift from what the classifier and fetcher use.

const T = require("../src/taxonomy");
const { SOURCES } = require("../src/sources");

function taxonomyDoc() {
  const L = ["# Taxonomy", "", "Ten categories, each mapped to the parts of SR 26-2 and the FS AI RMF it is relevant to. Generated from [`src/taxonomy.js`](../src/taxonomy.js) by `npm run build`; edit the code, not this page.", "", "## Frameworks", "",
    `- **${T.SR26_2.id}**, ${T.SR26_2.title} (${T.SR26_2.issued}). [Letter](${T.SR26_2.url}), [attachment](${T.SR26_2.attachment}). Supersedes ${T.SR26_2.supersedes.join(" and ")}. Section names and pages were checked against the attachment on 2026-12-28.`,
    `- **${T.FS_AI_RMF.id}**, ${T.FS_AI_RMF.title}. ${T.FS_AI_RMF.publisher}. [Source](${T.FS_AI_RMF.url}). ${T.FS_AI_RMF.note}`, "",
    "| SR 26-2 section | Name | Pages |", "| --- | --- | --- |",
    ...Object.entries(T.SR26_2.sections).map(([k, v]) => `| ${k} | ${v.name} | ${v.pages} |`), "",
    "| FS AI RMF function | Control objectives (secondary source) |", "| --- | --- |",
    ...Object.values(T.FS_AI_RMF.functions).map((v) => `| ${v.name} | ${v.controlObjectives} |`), "",
    `**Scope note.** ${T.SR26_2.scopeNote}`, "",
    "## Relevance", "",
    "An item is `ai` if its title or summary uses an AI term: " + T.AI_SIGNALS.map((s) => s.term).join(", ") + ". It is `model-risk` if it has no AI term but uses a model risk term: " + T.MODEL_RISK_SIGNALS.map((s) => s.term).join(", ") + ". It is `adjacent` if neither applies but one category scores 6 or more. Everything else is `out-of-scope`.", "",
    "## Categories", ""];
  for (const c of T.CATEGORIES) {
    L.push(`### ${c.label} (\`${c.key}\`)`, "", c.description, "",
      `- **Relevant to:** ${c.references.sr26_2.map((s) => `SR 26-2 ${s} ${T.SR26_2.sections[s].name}`).join("; ") || "no SR 26-2 section"}; FS AI RMF ${c.references.fsAiRmf.map((f) => T.FS_AI_RMF.functions[f].name).join(", ")}`,
      `- **Signals (weight):** ${c.signals.map((s) => `${s.term} (${s.weight})`).join(", ")}`,
      `- **Suggested review step:** ${c.reviewStep}`, "");
  }
  L.push("## Scoring", "", "Each signal found adds its weight, doubled when it is in the title. The highest score is the primary category; others scoring 3 or more are secondary (at most three). Ties go to the category listed first. Confidence is `strong` at 6 or more, otherwise `weak`.", "");
  return L.join("\n");
}

function sourcesDoc() {
  const L = ["# Sources", "", "Every source is the regulator's own feed or API. `fetched` means the feed itself was read and parsed on that date; `listed` means the URL is on the agency's official feed index but was not fetched during the build. Generated from [`src/sources.js`](../src/sources.js) by `npm run build`. Run `node bin/reglens.js sources --check` from your network before relying on a source.", "",
    "| ID | Agency | Kind | Checked | What it covers |", "| --- | --- | --- | --- | --- |"];
  for (const s of SOURCES) L.push(`| \`${s.id}\` | ${s.agency} | ${s.kind} | ${s.checked.how} ${s.checked.on} | ${s.name}.${s.notes ? ` ${s.notes}` : ""} |`);
  L.push("", "## Gaps and candidates", "",
    "- **FDIC:** no official RSS feed was found on 2026-12-28. FDIC rules reach RegLens through the Federal Register; FDIC press releases and Financial Institution Letters do not yet.",
    "- **Not yet added:** NCUA, FinCEN, SEC, FFIEC, the Basel Committee and state regulators. Each needs its official feed confirmed and a captured fixture before it is added.",
    "- **Federal Register AI query** is a full-text search and returns unrelated documents; the relevance step screens them out.", "",
    "## Quirks handled", "",
    "- OCC feeds declare Windows-1252, omit the weekday in dates, use lower-case channel element names and a relative channel link.",
    "- The Federal Reserve SR letter feed titles items by letter number only, puts the subject in the description, and is not in date order.",
    "- CFPB and NIST items often have empty descriptions, so classification relies on the title.",
    "- The FSB's narrower publications feed was empty; the site-wide feed is used.",
    "- The Federal Register API returns document types as display names (\"Rule\", \"Proposed Rule\") while its filters use codes (RULE, PRORULE).", "");
  return L.join("\n");
}

module.exports = { taxonomyDoc, sourcesDoc };
