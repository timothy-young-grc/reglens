// SPDX-License-Identifier: Apache-2.0
"use strict";

// The model-based classifier, tested with a stand-in client. No network and
// no API key: these tests check what RegLens does with each kind of answer.

const test = require("node:test");
const assert = require("node:assert/strict");
const { createAnthropicClassifier, OUTPUT_SCHEMA, DEFAULT_MODEL } = require("../src/classifiers/anthropic");
const T = require("../src/taxonomy");

const item = { id: "i1", source: "occ-bulletins", agency: "OCC", title: "Third-Party Relationships: AI Vendor Due Diligence", summary: "The OCC describes expectations for banks that rely on vendors for artificial intelligence models.", url: "", published: "2026-12-15T00:00:00.000Z", categories: [], documentType: null, commentsCloseOn: null, effectiveOn: null };

function stub(answer, extra = {}) {
  const calls = [];
  return {
    calls,
    beta: { messages: { create: async (req) => { calls.push(req); if (answer instanceof Error) throw answer; return { stop_reason: "end_turn", model: req.model, content: [{ type: "text", text: JSON.stringify(answer) }], ...extra }; } } },
  };
}

const good = {
  relevance: "ai", primary_category: "THIRD_PARTY_RISK", secondary_categories: ["VALIDATION_REQUIREMENTS"], urgency: "HIGH",
  rationale: "OCC guidance on relying on vendors for AI.",
  evidence: [{ category: "THIRD_PARTY_RISK", quote: "rely on vendors for artificial intelligence models" }, { category: "RELEVANCE", quote: "AI Vendor Due Diligence" }],
};

test("request: model, structured output, explicit effort and server-side fallback", async () => {
  const client = stub(good);
  await createAnthropicClassifier({ client }).classify(item);
  const req = client.calls[0];
  assert.equal(req.model, DEFAULT_MODEL);
  assert.equal(req.output_config.format.type, "json_schema");
  assert.deepEqual(req.output_config.format.schema, OUTPUT_SCHEMA);
  assert.equal(req.output_config.effort, "medium");
  assert.equal(req.fallbacks, "default");
  assert.deepEqual(req.betas, ["server-side-fallback-2026-07-01"]);
  assert.ok(!("thinking" in req));
  assert.match(req.messages[0].content, /<item>[\s\S]*Third-Party Relationships[\s\S]*<\/item>/);
});

test("grounded answer is accepted; references still come from the table", async () => {
  const c = await createAnthropicClassifier({ client: stub(good) }).classify(item);
  assert.equal(c.primary, "THIRD_PARTY_RISK");
  assert.match(c.classifier, /^anthropic:/);
  assert.deepEqual(c.references, T.referencesFor("THIRD_PARTY_RISK"));
  assert.deepEqual(c.secondary, []); // no verified quote supports the secondary category
  assert.match(c.rationale, /Model-written/);
});

test("a fabricated quote is dropped; with none left for the primary, rules take over", async () => {
  const fake = { ...good, evidence: [{ category: "THIRD_PARTY_RISK", quote: "banks must terminate all AI vendors by March" }] };
  const c = await createAnthropicClassifier({ client: stub(fake) }).classify(item);
  assert.match(c.classifier, /^rules@.*fallback from anthropic: no verifiable quote/);
  assert.equal(c.discardedQuotes, 1);
});

test("refusal, schema failure, truncation, bad JSON and API errors fall back to rules", async () => {
  const cases = [
    stub(good, { stop_reason: "refusal" }),
    stub(good, { stop_reason: "schema_enforcement_failed" }),
    stub(good, { stop_reason: "max_tokens" }),
    { beta: { messages: { create: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "not json" }] }) } } },
    stub(Object.assign(new Error("overloaded"), { status: 529 })),
    stub({ ...good, primary_category: "INVENTED" }),
    stub({ ...good, urgency: "EXTREME" }),
  ];
  for (const client of cases) {
    const c = await createAnthropicClassifier({ client }).classify(item);
    assert.match(c.classifier, /fallback from anthropic/);
    assert.ok(c.fallbackReason);
  }
});

test("out-of-scope answers need no quotes", async () => {
  const c = await createAnthropicClassifier({ client: stub({ relevance: "out-of-scope", primary_category: "NONE", secondary_categories: [], urgency: "NONE", rationale: "Not about AI.", evidence: [] }) }).classify(item);
  assert.equal(c.primary, null);
  assert.equal(c.urgency, "NONE");
});

test("missing SDK is reported with an install hint", async () => {
  const cls = createAnthropicClassifier({});
  try { require.resolve("@anthropic-ai/sdk"); return; } catch { /* expected in this repo */ }
  await assert.rejects(cls.classify(item), /npm install @anthropic-ai\/sdk/);
});
