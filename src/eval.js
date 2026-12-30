// SPDX-License-Identifier: Apache-2.0
"use strict";

// Scores a classifier against eval/labelled.json. Reports relevance accuracy
// (four classes and in/out of scope), primary-category accuracy on items the
// labels call in scope, and per-category precision and recall.

const fs = require("node:fs");
const path = require("node:path");
const T = require("./taxonomy");

function loadLabelled(file) {
  return JSON.parse(fs.readFileSync(file || path.join(__dirname, "..", "eval", "labelled.json"), "utf8"));
}

async function runEval(classifier, file) {
  const set = loadLabelled(file);
  const rows = [];
  for (const it of set.items) {
    const item = { ...it, url: "", categories: [], documentType: null, commentsCloseOn: null, effectiveOn: null };
    const c = await classifier.classify(item);
    rows.push({ id: it.id, provenance: it.provenance, expect: it.expect, got: { relevance: c.relevance, primary: c.primary } });
  }
  const inScope = (r) => r !== "out-of-scope";
  const n = rows.length;
  const rel4 = rows.filter((r) => r.got.relevance === r.expect.relevance).length;
  const rel2 = rows.filter((r) => inScope(r.got.relevance) === inScope(r.expect.relevance)).length;
  const scoped = rows.filter((r) => r.expect.primary);
  const cat = scoped.filter((r) => r.got.primary === r.expect.primary).length;
  const perCategory = {};
  for (const k of T.CATEGORY_KEYS) {
    const tp = rows.filter((r) => r.got.primary === k && r.expect.primary === k).length;
    const fp = rows.filter((r) => r.got.primary === k && r.expect.primary !== k).length;
    const fn = rows.filter((r) => r.expect.primary === k && r.got.primary !== k).length;
    perCategory[k] = { support: tp + fn, precision: tp + fp ? round(tp / (tp + fp)) : null, recall: tp + fn ? round(tp / (tp + fn)) : null };
  }
  return {
    classifier: classifier.name,
    items: n,
    relevanceAccuracy: round(rel4 / n),
    inScopeAccuracy: round(rel2 / n),
    primaryCategoryAccuracy: round(cat / scoped.length),
    perCategory,
    misses: rows.filter((r) => r.got.relevance !== r.expect.relevance || r.got.primary !== r.expect.primary),
  };
}

function round(x) { return Math.round(x * 1000) / 1000; }

function formatEval(r) {
  const L = [];
  L.push(`# Classifier evaluation: ${r.classifier}`);
  L.push("");
  L.push(`Labelled items: ${r.items} (see eval/labelled.json for provenance and caveats).`);
  L.push("");
  L.push("| Measure | Result |");
  L.push("| --- | --- |");
  L.push(`| Relevance, four classes | ${pct(r.relevanceAccuracy)} |`);
  L.push(`| In scope vs out of scope | ${pct(r.inScopeAccuracy)} |`);
  L.push(`| Primary category, in-scope items | ${pct(r.primaryCategoryAccuracy)} |`);
  L.push("");
  L.push("| Category | Support | Precision | Recall |");
  L.push("| --- | --- | --- | --- |");
  for (const [k, v] of Object.entries(r.perCategory)) L.push(`| ${k} | ${v.support} | ${v.precision === null ? "n/a" : pct(v.precision)} | ${v.recall === null ? "n/a" : pct(v.recall)} |`);
  L.push("");
  L.push("## Misses");
  L.push("");
  if (!r.misses.length) L.push("None.");
  for (const m of r.misses) L.push(`- ${m.id} (${m.provenance}): expected ${m.expect.relevance}/${m.expect.primary || "none"}, got ${m.got.relevance}/${m.got.primary || "none"}`);
  L.push("");
  return L.join("\n");
}

function pct(x) { return `${(x * 100).toFixed(1)}%`; }

module.exports = { runEval, formatEval, loadLabelled };
