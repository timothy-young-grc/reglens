// SPDX-License-Identifier: Apache-2.0
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { fixtureSnapshot } = require("./helpers");
const { loadClassifier, classifySnapshot } = require("../src/classify");
const { buildDigest, windowFrom } = require("../src/digest");
const { renderMarkdown, renderHtml } = require("../src/render");
const { stableStringify } = require("../src/stable-json");

async function classified(overrides) {
  return classifySnapshot(await fixtureSnapshot({ overrides }), await loadClassifier("rules"));
}

test("digest: byte-identical across runs and records its input hash", async () => {
  const a = buildDigest(await classified(), { week: "2026-W51" });
  const b = buildDigest(await classified(), { week: "2026-W51" });
  assert.equal(stableStringify(a), stableStringify(b));
  assert.equal(renderMarkdown(a), renderMarkdown(b));
  assert.equal(renderHtml(a), renderHtml(b));
  assert.match(a.builtFrom.classifiedSha256, /^[0-9a-f]{64}$/);
});

test("digest: window is the ISO week, end exclusive", async () => {
  const c = await classified();
  const d = buildDigest(c, { week: "2026-W51" });
  const inWin = c.items.filter((i) => i.published >= "2026-12-14" && i.published < "2026-12-21").length;
  assert.equal(d.counts.inWindow, inWin);
  assert.equal(d.top[0].title, "NIST Initiates Effort to Help Distinguish Deepfakes From Real Evidence");
  assert.ok(d.top.every((t) => ["ai", "model-risk"].includes(t.relevance)));
  assert.throws(() => windowFrom({ week: "2026-W99" }), /Invalid ISO week/);
  assert.throws(() => windowFrom({ since: "2026-12-10", until: "2026-12-01" }), /since < until/);
  assert.throws(() => windowFrom({}), /needs --week/);
});

test("digest: coverage names failed sources and says the digest may be incomplete", async () => {
  const d = buildDigest(await classified({ "nist-news": async () => new Response("", { status: 500 }) }), { week: "2026-W51" });
  assert.equal(d.counts.sourcesFailed, 1);
  assert.match(d.brief, /could not be read \(nist-news\)/);
  assert.match(renderMarkdown(d), /\| nist-news \(NIST\) \| no: HTTP 500 \| 0 \|/);
  assert.equal(d.top.length, 0);
});

test("markdown: required sections", async () => {
  const md = renderMarkdown(buildDigest(await classified(), { week: "2026-W51" }));
  for (const h of ["## Week in brief", "## Top items", "## Suggested review steps", "## Watch list", "## Coverage", "## Method and limits"]) assert.ok(md.includes(h), h);
});

test("html: self-contained, no scripts, no remote resources, links are https only", async () => {
  const c = await classified();
  c.items[0].url = "javascript:alert(1)";
  c.items[0].title = "<img src=x onerror=alert(1)>";
  const html = renderHtml(buildDigest(c, { since: "2026-01-01", until: "2027-01-01" }));
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script|javascript:|<img|@import|<link /i);
  for (const m of html.matchAll(/href="([^"]+)"/g)) assert.match(m[1], /^https:\/\//);
});

test("digest: when every source fails, the brief says there is no content", async () => {
  const down = async () => new Response("", { status: 503 });
  const overrides = Object.fromEntries(["frb-bcreg", "frb-sr-letters", "occ-bulletins", "cfpb-newsroom", "fsb", "nist-news", "fr-banking-rules"].map((id) => [id, down]));
  const d = buildDigest(await classified(overrides), { week: "2026-W51" });
  assert.match(d.brief, /^No source could be read/);
  assert.equal(d.counts.sourcesOk, 0);
});
