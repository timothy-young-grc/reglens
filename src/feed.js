// SPDX-License-Identifier: Apache-2.0
"use strict";

// Reads RSS 2.0, RSS 1.0 (RDF) and Atom documents, and Federal Register API
// JSON, into raw entries: { title, link, published, summary, categories, guid,
// extra }. Normalization (ids, canonical URLs, plain text) happens later.

const { parseXml, child, childrenNamed, textOf, local } = require("./xml");
const { parseDate } = require("./dates");

class FeedError extends Error {}

function parseFeed(text) {
  const root = parseXml(text);
  const kind = local(root.name).toLowerCase();
  if (kind === "rss") return parseRss(root);
  if (kind === "rdf") return parseRdf(root);
  if (kind === "feed") return parseAtom(root);
  throw new FeedError(`Not a feed: root element <${root.name}>`);
}

function parseRss(root) {
  const channel = child(root, "channel");
  if (!channel) throw new FeedError("RSS document has no <channel>");
  return {
    format: "rss",
    title: textOf(child(channel, "title")).trim(),
    items: childrenNamed(channel, "item").map(rssItem),
  };
}

function parseRdf(root) {
  const channel = child(root, "channel");
  return {
    format: "rdf",
    title: channel ? textOf(child(channel, "title")).trim() : "",
    items: childrenNamed(root, "item").map(rssItem),
  };
}

function rssItem(el) {
  const dateEl = child(el, "pubDate") || child(el, "date") || child(el, "published") || child(el, "updated");
  const rawDate = dateEl ? textOf(dateEl).trim() : "";
  const guidEl = child(el, "guid");
  let link = textOf(child(el, "link")).trim();
  if (!link && guidEl && guidEl.attrs.isPermaLink !== "false") link = textOf(guidEl).trim();
  const contentEl = el.children.find((c) => c.name === "content:encoded");
  const desc = textOf(child(el, "description")) || (contentEl ? textOf(contentEl) : "");
  return {
    title: textOf(child(el, "title")),
    link,
    published: parseDate(rawDate),
    rawDate,
    summary: desc,
    categories: childrenNamed(el, "category").map((c) => textOf(c).trim()).filter(Boolean),
    guid: guidEl ? textOf(guidEl).trim() : "",
    extra: {},
  };
}

function parseAtom(root) {
  return {
    format: "atom",
    title: textOf(child(root, "title")).trim(),
    items: childrenNamed(root, "entry").map((el) => {
      const links = childrenNamed(el, "link");
      const alt = links.find((l) => !l.attrs.rel || l.attrs.rel === "alternate") || links[0];
      const dateEl = child(el, "published") || child(el, "updated");
      const rawDate = dateEl ? textOf(dateEl).trim() : "";
      return {
        title: textOf(child(el, "title")),
        link: alt ? (alt.attrs.href || "").trim() : "",
        published: parseDate(rawDate),
        rawDate,
        summary: textOf(child(el, "summary")) || textOf(child(el, "content")),
        categories: childrenNamed(el, "category").map((c) => (c.attrs.term || c.attrs.label || "").trim()).filter(Boolean),
        guid: textOf(child(el, "id")).trim(),
        extra: {},
      };
    }),
  };
}

// The API returns display names ("Rule", "Proposed Rule"); filters use the codes.
const FR_TYPES = { RULE: "Rule", PRORULE: "Proposed Rule", NOTICE: "Notice", PRESDOCU: "Presidential Document" };

// Federal Register API: GET /api/v1/documents.json
function parseFederalRegister(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new FeedError("Federal Register response is not JSON"); }
  if (!data || !Array.isArray(data.results)) throw new FeedError("Federal Register response has no results array");
  return {
    format: "federal-register",
    title: "Federal Register",
    items: data.results.map((r) => {
      const type = typeof r.type === "string" ? r.type : "";
      const typeCode = Object.keys(FR_TYPES).find((k) => FR_TYPES[k].toLowerCase() === type.toLowerCase() || k === type) || "";
      return {
        title: String(r.title || ""),
        link: String(r.html_url || ""),
        published: parseDate(String(r.publication_date || "")),
        rawDate: String(r.publication_date || ""),
        summary: String(r.abstract || ""),
        categories: (Array.isArray(r.agencies) ? r.agencies : []).map((a) => String((a && a.name) || "")).filter(Boolean),
        guid: String(r.document_number || ""),
        extra: {
          documentType: typeCode || null,
          documentNumber: r.document_number || null,
          commentsCloseOn: parseDate(String(r.comments_close_on || "")),
          effectiveOn: parseDate(String(r.effective_on || "")),
          agencies: (Array.isArray(r.agencies) ? r.agencies : []).map((a) => String((a && (a.slug || a.name)) || "")).filter(Boolean),
        },
      };
    }),
  };
}

module.exports = { parseFeed, parseFederalRegister, FeedError };
