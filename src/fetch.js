// SPDX-License-Identifier: Apache-2.0
"use strict";

// Fetches every source, parses it and returns a snapshot. A failed source is
// recorded, never silently dropped: the digest reports coverage so a reader
// can tell "nothing was published" from "we could not read the feed".

const { decodeBytes } = require("./decode");
const { parseFeed, parseFederalRegister } = require("./feed");
const { normalizeItem, dedupe, sha256 } = require("./normalize");
const { isOfficialUrl } = require("./sources");
const { stableStringify } = require("./stable-json");

const VERSION = require("../package.json").version;
function userAgent() {
  const contact = process.env.REGLENS_CONTACT ? `; ${process.env.REGLENS_CONTACT.replace(/[^\x20-\x7E]/g, "").slice(0, 120)}` : "";
  return `RegLens/${VERSION} (open-source regulatory feed reader${contact})`;
}
const MAX_BYTES = 8 * 1024 * 1024;

async function readLimited(res, limit) {
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) { await reader.cancel(); throw new Error(`response larger than ${limit} bytes`); }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

async function fetchSource(source, opts = {}) {
  const fetchImpl = opts.fetch || globalThis.fetch;
  const timeoutMs = opts.timeoutMs || 20000;
  const allowed = opts.isAllowedUrl || isOfficialUrl;
  if (!allowed(source.url)) throw new Error("source URL is not an allowed official https URL");
  const attempts = opts.retries === undefined ? 2 : opts.retries + 1;
  let lastErr;
  for (let a = 0; a < attempts; a++) {
    try {
      const res = await fetchImpl(source.url, {
        headers: { "user-agent": userAgent(), accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.5" },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.url && res.url !== source.url && !allowed(res.url)) throw new Error("redirected to a non-official host");
      if (res.status >= 500 && a + 1 < attempts) { lastErr = new Error(`HTTP ${res.status}`); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await readLimited(res, opts.maxBytes || MAX_BYTES);
      const { text } = decodeBytes(bytes, res.headers.get("content-type"));
      const feed = source.kind === "federal-register" ? parseFederalRegister(text) : parseFeed(text);
      return { feed, httpStatus: res.status };
    } catch (err) {
      lastErr = err;
      if (err && err.name === "TimeoutError") break;
    }
  }
  throw lastErr;
}

async function buildSnapshot(sources, opts = {}) {
  const fetchedAt = opts.now || new Date().toISOString();
  const statuses = [];
  let items = [];
  for (const source of sources) {
    try {
      const { feed } = await fetchSource(source, opts);
      const normalized = feed.items.map((raw) => normalizeItem(raw, source)).filter((it) => it.title);
      const undated = normalized.filter((it) => !it.published).length;
      items = items.concat(normalized);
      statuses.push({ id: source.id, agency: source.agency, url: source.url, ok: true, itemCount: normalized.length, undated, error: null });
    } catch (err) {
      statuses.push({ id: source.id, agency: source.agency, url: source.url, ok: false, itemCount: 0, undated: 0, error: describeError(err) });
    }
  }
  return makeSnapshot({ fetchedAt, sources: statuses, items });
}

// Node's fetch reports network failures as "fetch failed"; the cause says why.
function describeError(err) {
  if (!err) return "unknown error";
  const cause = err.cause && (err.cause.code || err.cause.message);
  return cause && err.message === "fetch failed" ? `network error (${cause})` : String(err.message || err);
}

function makeSnapshot({ fetchedAt, sources, items }) {
  const unique = dedupe(items).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { schema: "reglens.snapshot/1", engine: VERSION, fetchedAt, sources, items: unique };
}

function snapshotDigest(snapshot) { return sha256(stableStringify(snapshot)); }

module.exports = { fetchSource, buildSnapshot, makeSnapshot, snapshotDigest, userAgent, describeError };
