// SPDX-License-Identifier: Apache-2.0
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseXml, XmlError } = require("../src/xml");
const { parseFeed, parseFederalRegister, FeedError } = require("../src/feed");
const { parseDate, isoWeekRange, isoWeekLabel } = require("../src/dates");
const { decodeBytes, sniffCharset } = require("../src/decode");
const { htmlToText, decodeEntities } = require("../src/text");
const { FIX } = require("./helpers");

const fixture = (f) => fs.readFileSync(path.join(FIX, f));

test("XML: CDATA, entities, namespaces and attributes", () => {
  const el = parseXml('<?xml version="1.0"?><a x="1 &amp; 2"><b><![CDATA[<p>hi</p>]]></b><dc:c>&#8217;&#x2014;&nbsp;</dc:c><d/></a>');
  assert.equal(el.attrs.x, "1 & 2");
  assert.equal(el.children[0].text, "<p>hi</p>");
  assert.equal(el.children[1].text, "\u2019\u2014 ");
  assert.equal(el.children[2].name, "d");
});

test("XML: never expands DTD entities and refuses oversized or deep input", () => {
  const evil = '<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><r>&x;</r>';
  assert.equal(parseXml(evil).text, "&x;");
  assert.throws(() => parseXml("<a>".repeat(100) + "</a>".repeat(100)), XmlError);
  assert.throws(() => parseXml("x".repeat(10), { maxBytes: 5, maxDepth: 64, maxElements: 10 }), XmlError);
  assert.throws(() => parseXml("<a><!-- open"), XmlError);
  assert.throws(() => parseXml("just text"), XmlError);
});

test("dates: formats seen in regulator feeds", () => {
  assert.equal(parseDate("Mon, 21 Dec 2026 21:00:00 GMT"), "2026-12-21T21:00:00.000Z");
  assert.equal(parseDate("22 Dec 2026 18:00:00 -0500"), "2026-12-22T23:00:00.000Z"); // OCC: no weekday
  assert.equal(parseDate("Thu, 10 Dec 2026 00:00:00 -0500"), "2026-12-10T05:00:00.000Z");
  assert.equal(parseDate("Tue, 15 Dec 2026 12:01:51 +0000"), "2026-12-15T12:01:51.000Z");
  assert.equal(parseDate("Wed, 09 Dec 2026 12:00:00 EST"), "2026-12-09T17:00:00.000Z");
  assert.equal(parseDate("2026-12-16T10:00:00-05:00"), "2026-12-16T15:00:00.000Z");
  assert.equal(parseDate("2026-09-01"), "2026-09-01T00:00:00.000Z");
  assert.equal(parseDate("March 2, 2027"), "2027-03-02T00:00:00.000Z");
  for (const bad of ["", "soon", "31 Feb 2026", "2026-13-01", "Mon, 21 Foo 2026 21:00:00 GMT", "21 Dec 2026 10:00 XYZ"]) assert.equal(parseDate(bad), null, bad);
});

test("dates: ISO weeks", () => {
  assert.deepEqual(isoWeekRange("2026-W51"), { start: "2026-12-14T00:00:00.000Z", end: "2026-12-21T00:00:00.000Z" });
  assert.equal(isoWeekLabel("2026-12-20T23:59:59.000Z"), "2026-W51");
  assert.equal(isoWeekLabel("2027-01-01T00:00:00.000Z"), "2026-W53");
  assert.equal(isoWeekRange("2025-W53"), null);
  assert.equal(isoWeekRange("2026-51"), null);
  for (let d = Date.UTC(2020, 0, 1); d < Date.UTC(2030, 0, 1); d += 86400000 * 3) {
    const iso = new Date(d).toISOString();
    const r = isoWeekRange(isoWeekLabel(iso));
    assert.ok(r.start <= iso && iso < r.end, iso);
  }
});

test("charset: Windows-1252 OCC feed decodes its apostrophe", () => {
  const bytes = fixture("occ-bulletins.xml");
  assert.equal(sniffCharset(bytes, "text/xml"), "windows-1252");
  const { text } = decodeBytes(bytes, "text/xml");
  const feed = parseFeed(text);
  assert.ok(feed.items[1].title.includes("FFIEC\u2019s"));
  assert.equal(feed.items[0].published, "2026-12-22T23:00:00.000Z");
  assert.equal(sniffCharset(Buffer.from([0xef, 0xbb, 0xbf, 0x3c]), ""), "utf-8");
  assert.equal(sniffCharset(Buffer.from("<x/>"), "text/xml; charset=ISO-8859-1"), "iso-8859-1");
});

test("charset: Windows-1252 high block decodes the same on every Node version", () => {
  const { decodeWindows1252 } = require("../src/decode.js");
  const bytes = Buffer.from([0x80, 0x85, 0x91, 0x92, 0x93, 0x94, 0x96, 0x97, 0x99, 0x81, 0xe9, 0x41]);
  assert.equal(decodeWindows1252(bytes), "\u20ac\u2026\u2018\u2019\u201c\u201d\u2013\u2014\u2122\u0081\u00e9A");
  assert.equal(decodeBytes(Buffer.from([0x92]), "text/plain; charset=iso-8859-1").text, "\u2019");
});

test("feeds: every captured fixture parses with dated items and links", () => {
  for (const f of ["frb-bcreg.xml", "frb-sr-letters.xml", "cfpb-newsroom.xml", "fsb.xml", "nist-news.xml"]) {
    const feed = parseFeed(decodeBytes(fixture(f)).text);
    assert.equal(feed.format, "rss", f);
    assert.ok(feed.items.length >= 2, f);
    for (const it of feed.items) {
      assert.ok(it.title.trim(), f);
      assert.match(it.link, /^https:\/\//, f);
      assert.ok(it.published, `${f}: ${it.rawDate}`);
    }
  }
  const sr = parseFeed(fixture("frb-sr-letters.xml").toString("utf8"));
  assert.equal(htmlToText(sr.items[1].summary), "Revised Guidance on Model Risk Management");
});

test("feeds: Atom entries use the alternate link and HTML titles become text", () => {
  const feed = parseFeed(fixture("atom-sample.xml").toString("utf8"));
  assert.equal(feed.format, "atom");
  const e = feed.items[0];
  assert.equal(e.link, "https://example.gov/a");
  assert.equal(htmlToText(e.title), "Guidance on generative AI & vendor models");
  assert.deepEqual(e.categories, ["Supervision"]);
  assert.equal(e.published, "2026-12-16T15:00:00.000Z");
});

test("feeds: Federal Register JSON maps type codes and deadlines", () => {
  const feed = parseFederalRegister(fixture("fr-banking-rules.json").toString("utf8"));
  assert.equal(feed.items.length, 3);
  assert.equal(feed.items[0].extra.documentType, "RULE");
  assert.equal(feed.items[0].extra.effectiveOn, "2026-10-01T00:00:00.000Z");
  assert.equal(feed.items[1].extra.commentsCloseOn, "2026-11-13T00:00:00.000Z");
  assert.ok(feed.items[0].extra.agencies.includes("comptroller-of-the-currency"));
  assert.throws(() => parseFederalRegister("<html>"), FeedError);
  assert.throws(() => parseFederalRegister("{}"), FeedError);
});

test("feeds: non-feed XML is rejected", () => {
  assert.throws(() => parseFeed("<html><body>blocked</body></html>"), FeedError);
});

test("text: HTML to text and entity decoding", () => {
  assert.equal(htmlToText("<p>A&nbsp;<b>bold</b><br/>line</p><script>x()</script>"), "A bold line");
  assert.equal(decodeEntities("&amp;lt; &#xD800; &unknown;"), "&lt; \uFFFD &unknown;");
});
