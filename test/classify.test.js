// SPDX-License-Identifier: Apache-2.0
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../src/classifiers/rules");
const T = require("../src/taxonomy");
const { foldForMatch } = require("../src/text");
const { loadLabelled, runEval } = require("../src/eval");
const { loadClassifier, classifySnapshot, conform } = require("../src/classify");
const { fixtureSnapshot } = require("./helpers");

const item = (over) => ({ id: "x", source: "frb-bcreg", agency: "FRB", title: "", summary: "", url: "", published: "2026-12-15T00:00:00.000Z", categories: [], documentType: null, commentsCloseOn: null, effectiveOn: null, ...over });

test("rules: every evidence quote is verbatim text from the item", async () => {
  for (const it of loadLabelled().items) {
    const c = rules.classify(item(it));
    for (const e of c.evidence) {
      assert.ok(item(it)[e.field].includes(e.quote), `${it.id}: quote not found in ${e.field}`);
      assert.ok(e.quote.includes(e.match), `${it.id}: match outside quote`);
    }
  }
});

test("rules: references come only from the taxonomy table", () => {
  for (const it of loadLabelled().items) {
    const c = rules.classify(item(it));
    if (!c.primary) { assert.deepEqual(c.references, { sr26_2: [], fsAiRmf: [] }); continue; }
    assert.deepEqual(c.references, T.referencesFor(c.primary));
    for (const r of c.references.sr26_2) assert.equal(T.SR26_2.sections[r.section].name, r.name);
  }
});

test("rules: deterministic and independent of item order", () => {
  const items = loadLabelled().items.map(item);
  const a = items.map(rules.classify);
  const b = items.slice().reverse().map(rules.classify).reverse();
  assert.deepEqual(a, b);
});

test("rules: generative and agentic AI carry the SR 26-2 scope note", () => {
  const c = rules.classify(item({ title: "Agencies request comment on agentic AI in payments" }));
  assert.equal(c.primary, "GENERATIVE_AI");
  assert.match(c.scopeNote, /footnote 3/);
  assert.equal(rules.classify(item({ title: "Guidance on model validation" })).scopeNote, null);
});

test("rules: 'AI' must be a whole upper-case word", () => {
  assert.equal(rules.classify(item({ title: "Chairman remarks in Dubai on capital" })).relevance, "out-of-scope");
  assert.equal(rules.classify(item({ title: "Remarks on AI in banking" })).relevance, "ai");
});

test("rules: document type, urgency and horizon", () => {
  const enf = rules.classify(item({ title: "OCC issues consent order over AI underwriting model controls" }));
  assert.equal(enf.documentType, "ENFORCEMENT"); assert.equal(enf.urgency, "HIGH"); assert.equal(enf.horizon, "IMMEDIATE");
  const prop = rules.classify(item({ title: "Agencies request comment on AI vendor risk", summary: "Comments must be received on or before January 14, 2027." }));
  assert.equal(prop.documentType, "PROPOSAL"); assert.equal(prop.urgency, "MEDIUM");
  assert.deepEqual([prop.deadline.kind, prop.deadline.date], ["comments-close", "2027-01-14"]);
  assert.equal(prop.horizon, "30_DAYS");
  const speech = rules.classify(item({ title: "Speech on AI and the future of banking", source: "frb-speeches" }));
  assert.equal(speech.documentType, "SPEECH"); assert.equal(speech.urgency, "LOW"); assert.equal(speech.horizon, "WATCH");
  const fr = rules.classify(item({ title: "Third-Party Risk Management for AI Services", documentType: "PRORULE", commentsCloseOn: "2027-03-01T00:00:00.000Z" }));
  assert.equal(fr.documentType, "PROPOSAL"); assert.equal(fr.horizon, "90_DAYS");
  const out = rules.classify(item({ title: "Federal Reserve announces results of stress tests" }));
  assert.equal(out.urgency, "NONE"); assert.equal(out.horizon, null); assert.equal(out.primary, null);
});

test("rules: adjacent items rank one urgency level lower", () => {
  const c = rules.classify(item({ title: "Federal Reserve Board announces termination of enforcement action", source: "frb-enforcement" }));
  assert.equal(c.relevance, "adjacent");
  assert.equal(c.urgency, "MEDIUM");
});

test("eval: rules classifier meets its published floor on the labelled set", async () => {
  const r = await runEval({ name: "rules", classify: rules.classify });
  assert.equal(r.items, 40);
  assert.ok(r.inScopeAccuracy >= 0.95, `in-scope accuracy ${r.inScopeAccuracy}`);
  assert.ok(r.relevanceAccuracy >= 0.9, `relevance accuracy ${r.relevanceAccuracy}`);
  assert.ok(r.primaryCategoryAccuracy >= 0.85, `category accuracy ${r.primaryCategoryAccuracy}`);
});

test("classify: snapshot keeps order and attaches a classification to every item", async () => {
  const snap = await fixtureSnapshot();
  const out = await classifySnapshot(snap, await loadClassifier("rules"));
  assert.equal(out.items.length, snap.items.length);
  assert.ok(out.items.every((it, i) => it.id === snap.items[i].id && it.classification.itemId === it.id));
  const sr = out.items.find((i) => i.title === "SR 26-2");
  assert.equal(sr.classification.relevance, "model-risk");
});

test("classify: custom classifier output is held to the same checks", () => {
  const it = item({ title: "Guidance on AI vendor due diligence" });
  const r = conform(it, { relevance: "ai", primary: "THIRD_PARTY_RISK", urgency: "HIGH", rationale: "Vendor guidance.", evidence: [{ quote: "AI vendor due diligence" }, { quote: "a quote that is not there" }], secondary: ["NOT_A_CATEGORY"] }, "mine");
  assert.equal(r.primary, "THIRD_PARTY_RISK");
  assert.equal(r.evidence.length, 1);
  assert.deepEqual(r.secondary, []);
  assert.deepEqual(r.references, T.referencesFor("THIRD_PARTY_RISK"));
  assert.equal(conform(it, { primary: "MADE_UP" }, "mine").primary, null);
});

test("taxonomy: every category has signals, a review step and valid references", () => {
  for (const c of T.CATEGORIES) {
    assert.ok(c.signals.length >= 3, c.key);
    assert.ok(c.reviewStep, c.key);
    for (const s of c.references.sr26_2) assert.ok(T.SR26_2.sections[s], `${c.key}: ${s}`);
    for (const f of c.references.fsAiRmf) assert.ok(T.FS_AI_RMF.functions[f], `${c.key}: ${f}`);
  }
  const total = Object.values(T.FS_AI_RMF.functions).reduce((n, f) => n + f.controlObjectives, 0);
  assert.equal(total, 230);
  assert.equal(foldForMatch("It\u2019s \u201Cfine\u201D \u2013 ok"), "it's \"fine\" - ok");
});
