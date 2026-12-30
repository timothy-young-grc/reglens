// SPDX-License-Identifier: Apache-2.0
"use strict";

// Runs a classifier over a snapshot. Classifiers are pluggable: "rules"
// (default, offline), "anthropic" (optional, needs the SDK and credentials),
// or a path to a module exporting `classify(item)` (sync or async). Custom
// results are passed through the same reference table and checks.

const path = require("node:path");
const rules = require("./classifiers/rules");
const T = require("./taxonomy");
const { foldForMatch } = require("./text");

async function loadClassifier(spec, opts = {}) {
  if (!spec || spec === "rules") return { name: "rules", classify: rules.classify };
  if (spec === "anthropic") return require("./classifiers/anthropic").createAnthropicClassifier(opts);
  const mod = require(path.resolve(spec));
  const fn = typeof mod === "function" ? mod : mod.classify;
  if (typeof fn !== "function") throw new Error(`Classifier module ${spec} does not export classify(item)`);
  return { name: mod.name || path.basename(spec), classify: fn, custom: true };
}

// A custom classifier may decide categories, but references and evidence
// checks are applied here so its output is held to the same standard.
function conform(item, result, classifierName) {
  const base = rules.classify(item);
  if (!result || typeof result !== "object") return { ...base, fallbackReason: `${classifierName} returned nothing` };
  const primary = T.CATEGORY_KEYS.includes(result.primary) ? result.primary : null;
  const fields = { title: foldForMatch(item.title), summary: foldForMatch(item.summary || "") };
  const evidence = (Array.isArray(result.evidence) ? result.evidence : []).filter((e) => {
    const q = foldForMatch((e && e.quote) || "");
    return q.length >= 3 && (fields.title.includes(q) || fields.summary.includes(q));
  });
  return rules.finalize(item, {
    classifier: `custom:${classifierName}`,
    relevance: ["ai", "model-risk", "adjacent", "out-of-scope"].includes(result.relevance) ? result.relevance : base.relevance,
    primary,
    secondary: (result.secondary || []).filter((k) => T.CATEGORY_KEYS.includes(k) && k !== primary),
    confidence: primary ? "custom" : "none",
    scores: {},
    documentType: base.documentType,
    urgency: ["HIGH", "MEDIUM", "LOW", "NONE"].includes(result.urgency) ? result.urgency : base.urgency,
    horizon: base.horizon,
    deadline: base.deadline,
    evidence,
    scopeNote: base.scopeNote,
    rationale: typeof result.rationale === "string" ? result.rationale : undefined,
  });
}

async function classifySnapshot(snapshot, classifier, opts = {}) {
  const concurrency = Math.max(1, opts.concurrency || (classifier.name === "rules" ? 64 : 4));
  const items = snapshot.items.slice();
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      const item = items[i];
      const r = await classifier.classify(item);
      out[i] = classifier.custom ? conform(item, r, classifier.name) : r;
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, worker));
  return {
    schema: "reglens.classified/1",
    snapshot: { fetchedAt: snapshot.fetchedAt, engine: snapshot.engine, sources: snapshot.sources },
    classifier: classifier.name,
    items: items.map((item, i) => ({ ...item, classification: out[i] })),
  };
}

module.exports = { loadClassifier, classifySnapshot, conform };
