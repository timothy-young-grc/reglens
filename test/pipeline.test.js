// SPDX-License-Identifier: Apache-2.0
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { fixtureSnapshot, fixtureSources, fixtureFetch, FIXTURE_TIME } = require("./helpers");
const { buildSnapshot, fetchSource, snapshotDigest } = require("../src/fetch");
const { canonicalUrl, normalizeItem, dedupe } = require("../src/normalize");
const { SOURCES, isOfficialUrl, selectSources } = require("../src/sources");
const { stableStringify } = require("../src/stable-json");

test("sources: official https hosts only, unique ids, each checked and dated", () => {
  const ids = new Set();
  for (const s of SOURCES) {
    assert.ok(!ids.has(s.id), s.id); ids.add(s.id);
    assert.ok(isOfficialUrl(s.url), s.url);
    assert.ok(["fetched", "listed"].includes(s.checked.how), s.id);
    assert.match(s.checked.on, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(["rss", "federal-register"].includes(s.kind));
  }
  for (const bad of ["http://www.occ.gov/x", "https://evil.example/x", "https://www.occ.gov:8443/x", "https://user@www.occ.gov/", "file:///etc/passwd"]) assert.equal(isOfficialUrl(bad), false, bad);
  assert.throws(() => selectSources(["nope"]), /Unknown source/);
});

test("normalize: canonical URLs drop tracking and fragments", () => {
  assert.equal(canonicalUrl("http://WWW.Example.gov/a?utm_source=rss&b=2&a=1#top"), "https://www.example.gov/a?a=1&b=2");
  assert.equal(canonicalUrl("/rss/x.xml", "https://occ.gov/"), "https://occ.gov/rss/x.xml");
  assert.equal(canonicalUrl("javascript:alert(1)"), "");
});

test("normalize: ids are stable and duplicates across sources merge", () => {
  const src = { id: "a", agency: "X", url: "https://x.gov/feed" };
  const one = normalizeItem({ title: "T", link: "https://x.gov/1?utm_source=a", published: "2026-12-01T00:00:00.000Z" }, src);
  const two = normalizeItem({ title: "T", link: "https://x.gov/1", published: "2026-12-01T00:00:00.000Z" }, { ...src, id: "b" });
  assert.equal(one.id, two.id);
  const merged = dedupe([one, two]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].alsoIn, ["b"]);
});

test("snapshot: fixtures produce a complete, sorted, reproducible snapshot", async () => {
  const a = await fixtureSnapshot();
  const b = await fixtureSnapshot();
  assert.equal(stableStringify(a), stableStringify(b));
  assert.equal(snapshotDigest(a), snapshotDigest(b));
  assert.equal(a.fetchedAt, FIXTURE_TIME);
  assert.ok(a.sources.every((s) => s.ok));
  assert.equal(a.sources.length, fixtureSources().length);
  const ids = a.items.map((i) => i.id);
  assert.deepEqual(ids, ids.slice().sort());
  assert.ok(a.items.every((i) => i.url.startsWith("https://") && i.title));
});

test("snapshot: a failed source is recorded, not dropped", async () => {
  const snap = await fixtureSnapshot({ overrides: { "nist-news": async () => new Response("<html>Access denied</html>", { status: 403 }) } });
  const nist = snap.sources.find((s) => s.id === "nist-news");
  assert.equal(nist.ok, false);
  assert.match(nist.error, /HTTP 403/);
  assert.equal(snap.items.filter((i) => i.source === "nist-news").length, 0);
  const html = await fixtureSnapshot({ overrides: { fsb: async () => new Response("<html><body>maintenance</body></html>", { status: 200 }) } });
  assert.match(html.sources.find((s) => s.id === "fsb").error, /Not a feed/);
});

test("fetch: refuses non-official URLs and redirects off official hosts", async () => {
  await assert.rejects(fetchSource({ id: "x", kind: "rss", url: "https://evil.example/feed" }, { fetch: fixtureFetch() }), /not an allowed/);
  const redirected = async () => { const r = new Response("<rss/>", { status: 200 }); Object.defineProperty(r, "url", { value: "https://evil.example/" }); return r; };
  await assert.rejects(fetchSource(SOURCES[0], { fetch: redirected, retries: 0 }), /non-official/);
});

test("fetch: real HTTP over loopback, with retry on 5xx, size limit and timeout", async () => {
  let hits = 0;
  const server = http.createServer((req, res) => {
    hits++;
    if (req.url === "/flaky" && hits === 1) { res.writeHead(503); return res.end(); }
    if (req.url === "/big") { res.writeHead(200, { "content-type": "text/xml" }); return res.end("<rss>" + "x".repeat(5000) + "</rss>"); }
    if (req.url === "/slow") return setTimeout(() => { res.writeHead(200); res.end("<rss/>"); }, 2000);
    assert.match(req.headers["user-agent"], /^RegLens\//);
    res.writeHead(200, { "content-type": "application/rss+xml" });
    res.end('<rss version="2.0"><channel><title>t</title><item><title>Hello</title><link>https://x.gov/1</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>');
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const allow = () => true;
  try {
    const ok = await fetchSource({ id: "t", kind: "rss", url: `${base}/flaky` }, { isAllowedUrl: allow });
    assert.equal(ok.feed.items[0].title, "Hello");
    assert.equal(hits, 2);
    await assert.rejects(fetchSource({ id: "t", kind: "rss", url: `${base}/big` }, { isAllowedUrl: allow, maxBytes: 1000 }), /larger than/);
    await assert.rejects(fetchSource({ id: "t", kind: "rss", url: `${base}/slow` }, { isAllowedUrl: allow, timeoutMs: 200 }), (e) => e.name === "TimeoutError");
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test("snapshot: same document from two sources is merged", async () => {
  const dupFetch = async (url) => {
    const body = '<rss version="2.0"><channel><item><title>Same</title><link>https://www.occ.gov/1</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>';
    return new Response(body, { status: 200, headers: { "content-type": "text/xml" } });
  };
  const snap = await buildSnapshot(selectSources(["occ-news", "occ-bulletins"]), { fetch: dupFetch, now: FIXTURE_TIME });
  assert.equal(snap.items.length, 1);
  assert.equal(snap.items[0].source, "occ-bulletins"); // registry order: bulletins first
  assert.deepEqual(snap.items[0].alsoIn, ["occ-news"]);
});

test("fetch: network failures are reported with their cause", () => {
  const { describeError } = require("../src/fetch");
  assert.equal(describeError(Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } })), "network error (ENOTFOUND)");
  assert.equal(describeError(new Error("HTTP 403")), "HTTP 403");
});
