// SPDX-License-Identifier: Apache-2.0
"use strict";

// The official sources RegLens reads. Every URL is the regulator's own feed
// or API. "checked" records how the URL was confirmed and when:
//   "fetched"  - the feed itself was read and parsed as a valid feed;
//   "listed"   - the URL appears on the regulator's official feed index page.
// Run `reglens sources --check` to re-verify them from your own network.

const FR_FIELDS = ["title", "type", "abstract", "document_number", "html_url", "publication_date", "agencies", "comments_close_on", "effective_on"];

function federalRegisterUrl({ agencies = [], term = null, types = [], perPage = 50 }) {
  const p = new URLSearchParams();
  for (const a of agencies) p.append("conditions[agencies][]", a);
  for (const t of types) p.append("conditions[type][]", t);
  if (term) p.append("conditions[term]", term);
  for (const f of FR_FIELDS) p.append("fields[]", f);
  p.append("order", "newest");
  p.append("per_page", String(perPage));
  return `https://www.federalregister.gov/api/v1/documents.json?${p.toString()}`;
}

const SOURCES = [
  {
    id: "frb-bcreg", agency: "FRB", name: "Federal Reserve Board: banking and consumer regulatory policy press releases",
    kind: "rss", url: "https://www.federalreserve.gov/feeds/press_bcreg.xml",
    index: "https://www.federalreserve.gov/feeds", checked: { how: "fetched", on: "2026-12-28" },
  },
  {
    id: "frb-enforcement", agency: "FRB", name: "Federal Reserve Board: enforcement actions",
    kind: "rss", url: "https://www.federalreserve.gov/feeds/press_enforcement.xml",
    index: "https://www.federalreserve.gov/feeds", checked: { how: "listed", on: "2026-12-28" },
  },
  {
    id: "frb-sr-letters", agency: "FRB", name: "Federal Reserve Board: SR and CA letters, supervision manuals",
    kind: "rss", url: "https://www.federalreserve.gov/feeds/bankinginfo-rss.xml",
    index: "https://www.federalreserve.gov/feeds", checked: { how: "fetched", on: "2026-12-28" },
    notes: "Item titles are letter numbers (\"SR 26-2\"); the subject is in the description. Items are not in date order.",
  },
  {
    id: "frb-speeches", agency: "FRB", name: "Federal Reserve Board: speeches",
    kind: "rss", url: "https://www.federalreserve.gov/feeds/speeches.xml",
    index: "https://www.federalreserve.gov/feeds", checked: { how: "listed", on: "2026-12-28" },
  },
  {
    id: "occ-bulletins", agency: "OCC", name: "OCC bulletins",
    kind: "rss", url: "https://www.occ.gov/rss/occ_bulletins.xml",
    index: "https://occ.gov/rss/index-rss.html", checked: { how: "fetched", on: "2026-12-28" },
    notes: "Declared Windows-1252. Dates omit the weekday (\"22 Dec 2026 18:00:00 -0500\").",
  },
  {
    id: "occ-news", agency: "OCC", name: "OCC news releases",
    kind: "rss", url: "https://occ.gov/rss/occ_news.xml",
    index: "https://occ.gov/rss/index-rss.html", checked: { how: "listed", on: "2026-12-28" },
  },
  {
    id: "occ-speeches", agency: "OCC", name: "OCC speeches",
    kind: "rss", url: "https://occ.gov/rss/occ-speeches.xml",
    index: "https://occ.gov/rss/index-rss.html", checked: { how: "listed", on: "2026-12-28" },
  },
  {
    id: "cfpb-newsroom", agency: "CFPB", name: "CFPB newsroom",
    kind: "rss", url: "https://www.consumerfinance.gov/about-us/newsroom/feed/",
    index: "https://www.consumerfinance.gov/about-us/newsroom/", checked: { how: "fetched", on: "2026-12-28" },
  },
  {
    id: "fsb", agency: "FSB", name: "Financial Stability Board: all publications and news",
    kind: "rss", url: "https://www.fsb.org/feed/",
    index: "https://www.fsb.org/", checked: { how: "fetched", on: "2026-12-28" },
    notes: "The narrower /content_type/publications/feed/ returned no items on 2026-12-28, so the site-wide feed is used.",
  },
  {
    id: "nist-news", agency: "NIST", name: "NIST news",
    kind: "rss", url: "https://www.nist.gov/news-events/news/rss.xml",
    index: "https://www.nist.gov/news-events/news", checked: { how: "fetched", on: "2026-12-28" },
    notes: "Covers all of NIST; most items are not about AI and are screened out by the relevance step.",
  },
  {
    id: "fr-banking-rules", agency: "Federal Register", name: "Federal Register: final and proposed rules from OCC, Federal Reserve, FDIC and CFPB",
    kind: "federal-register",
    url: federalRegisterUrl({
      agencies: ["comptroller-of-the-currency", "federal-reserve-system", "federal-deposit-insurance-corporation", "consumer-financial-protection-bureau"],
      types: ["RULE", "PRORULE"],
    }),
    index: "https://www.federalregister.gov/reader-aids/developer-resources/rest-api", checked: { how: "fetched", on: "2026-12-28" },
    notes: "Also the FDIC's channel here: no official FDIC RSS feed was found on 2026-12-28. Comment deadlines come from comments_close_on. Checked with a shorter form of the same query.",
  },
  {
    id: "fr-ai-term", agency: "Federal Register", name: "Federal Register: any agency's rules, proposals and notices that mention artificial intelligence",
    kind: "federal-register",
    url: federalRegisterUrl({ term: "\"artificial intelligence\"", types: ["RULE", "PRORULE", "NOTICE"] }),
    index: "https://www.federalregister.gov/reader-aids/developer-resources/rest-api", checked: { how: "fetched", on: "2026-12-28" },
    notes: "Full-text match, so it is noisy; the relevance step keeps only items about AI or model risk. Checked with a shorter form of the same query.",
  },
];

// Hosts the fetcher will contact. Keeps a custom or edited source list from
// pointing RegLens at arbitrary hosts.
const OFFICIAL_HOSTS = [
  "www.federalreserve.gov", "federalreserve.gov", "www.occ.gov", "occ.gov", "www.occ.treas.gov",
  "www.consumerfinance.gov", "www.fsb.org", "www.nist.gov", "www.federalregister.gov", "www.fdic.gov",
];

function isOfficialUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && OFFICIAL_HOSTS.includes(u.hostname) && !u.username && !u.password && !u.port;
  } catch { return false; }
}

function selectSources(ids) {
  if (!ids || ids.length === 0) return SOURCES.slice();
  const unknown = ids.filter((id) => !SOURCES.some((s) => s.id === id));
  if (unknown.length) throw new Error(`Unknown source id: ${unknown.join(", ")}`);
  return SOURCES.filter((s) => ids.includes(s.id));
}

module.exports = { SOURCES, OFFICIAL_HOSTS, isOfficialUrl, selectSources, federalRegisterUrl };
