// SPDX-License-Identifier: Apache-2.0
"use strict";

const crypto = require("node:crypto");
const { htmlToText, collapse, truncate } = require("./text");

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|cid)$/i;

function canonicalUrl(raw, base) {
  if (!raw) return "";
  let u;
  try { u = new URL(raw.trim(), base); } catch { return ""; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "";
  u.protocol = "https:";
  u.hash = "";
  u.hostname = u.hostname.toLowerCase();
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.toString();
}

function sha256(s) { return crypto.createHash("sha256").update(s, "utf8").digest("hex"); }

// One raw feed entry -> the stored item shape.
function normalizeItem(raw, source) {
  const title = collapse(htmlToText(raw.title || ""));
  const url = canonicalUrl(raw.link, source.index || source.url);
  const summary = truncate(htmlToText(raw.summary || ""), 1200);
  const key = url || `${source.id}|${title}|${raw.published || raw.rawDate || ""}`;
  return {
    id: sha256(key).slice(0, 16),
    source: source.id,
    agency: source.agency,
    title,
    url,
    published: raw.published || null,
    summary,
    categories: (raw.categories || []).map((c) => collapse(c)).filter(Boolean).sort(),
    documentType: (raw.extra && raw.extra.documentType) || null,
    commentsCloseOn: (raw.extra && raw.extra.commentsCloseOn) || null,
    effectiveOn: (raw.extra && raw.extra.effectiveOn) || null,
  };
}

// Same document reached through two sources (for example an agency feed and
// the Federal Register) keeps the earliest-listed source and records the rest.
function dedupe(items) {
  const byId = new Map();
  const byTitle = new Map();
  const out = [];
  for (const it of items) {
    const tkey = `${it.title.toLowerCase()}|${(it.published || "").slice(0, 10)}`;
    const prev = byId.get(it.id) || (it.title ? byTitle.get(tkey) : undefined);
    if (prev) {
      prev.alsoIn = Array.from(new Set([...(prev.alsoIn || []), it.source])).filter((s) => s !== prev.source).sort();
      continue;
    }
    byId.set(it.id, it);
    if (it.title) byTitle.set(tkey, it);
    out.push(it);
  }
  return out;
}

module.exports = { canonicalUrl, normalizeItem, dedupe, sha256 };
