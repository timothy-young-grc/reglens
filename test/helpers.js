// SPDX-License-Identifier: Apache-2.0
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { selectSources } = require("../src/sources");
const { buildSnapshot } = require("../src/fetch");

const FIX = path.join(__dirname, "fixtures", "feeds");

// Sources with a captured fixture, and the content type each server sends.
const FIXTURES = {
  "frb-bcreg": ["frb-bcreg.xml", "text/xml"],
  "frb-sr-letters": ["frb-sr-letters.xml", "text/xml"],
  "occ-bulletins": ["occ-bulletins.xml", "text/xml"],
  "cfpb-newsroom": ["cfpb-newsroom.xml", "application/rss+xml; charset=utf-8"],
  "fsb": ["fsb.xml", "application/rss+xml; charset=UTF-8"],
  "nist-news": ["nist-news.xml", "application/rss+xml; charset=utf-8"],
  "fr-banking-rules": ["fr-banking-rules.json", "application/json; charset=utf-8"],
};

const FIXTURE_TIME = "2026-12-28T00:00:00.000Z";

function fixtureFetch(overrides = {}) {
  const byUrl = {};
  for (const s of selectSources(Object.keys(FIXTURES))) byUrl[s.url] = s.id;
  return async (url) => {
    const id = byUrl[url];
    if (overrides[id]) return overrides[id]();
    if (!id) return new Response("not found", { status: 404 });
    const [file, type] = FIXTURES[id];
    return new Response(fs.readFileSync(path.join(FIX, file)), { status: 200, headers: { "content-type": type } });
  };
}

function fixtureSources() { return selectSources(Object.keys(FIXTURES)); }

function fixtureSnapshot(opts = {}) {
  return buildSnapshot(fixtureSources(), { fetch: fixtureFetch(opts.overrides), now: FIXTURE_TIME, retries: 0 });
}

module.exports = { FIX, FIXTURES, FIXTURE_TIME, fixtureFetch, fixtureSources, fixtureSnapshot };
