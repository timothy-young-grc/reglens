# Sources

Every source is the regulator's own feed or API. `fetched` means the feed itself was read and parsed on that date; `listed` means the URL is on the agency's official feed index but was not fetched during the build. Generated from [`src/sources.js`](../src/sources.js) by `npm run build`. Run `node bin/reglens.js sources --check` from your network before relying on a source.

| ID | Agency | Kind | Checked | What it covers |
| --- | --- | --- | --- | --- |
| `frb-bcreg` | FRB | rss | fetched 2026-12-28 | Federal Reserve Board: banking and consumer regulatory policy press releases. |
| `frb-enforcement` | FRB | rss | listed 2026-12-28 | Federal Reserve Board: enforcement actions. |
| `frb-sr-letters` | FRB | rss | fetched 2026-12-28 | Federal Reserve Board: SR and CA letters, supervision manuals. Item titles are letter numbers ("SR 26-2"); the subject is in the description. Items are not in date order. |
| `frb-speeches` | FRB | rss | listed 2026-12-28 | Federal Reserve Board: speeches. |
| `occ-bulletins` | OCC | rss | fetched 2026-12-28 | OCC bulletins. Declared Windows-1252. Dates omit the weekday ("22 Dec 2026 18:00:00 -0500"). |
| `occ-news` | OCC | rss | listed 2026-12-28 | OCC news releases. |
| `occ-speeches` | OCC | rss | listed 2026-12-28 | OCC speeches. |
| `cfpb-newsroom` | CFPB | rss | fetched 2026-12-28 | CFPB newsroom. |
| `fsb` | FSB | rss | fetched 2026-12-28 | Financial Stability Board: all publications and news. The narrower /content_type/publications/feed/ returned no items on 2026-12-28, so the site-wide feed is used. |
| `nist-news` | NIST | rss | fetched 2026-12-28 | NIST news. Covers all of NIST; most items are not about AI and are screened out by the relevance step. |
| `fr-banking-rules` | Federal Register | federal-register | fetched 2026-12-28 | Federal Register: final and proposed rules from OCC, Federal Reserve, FDIC and CFPB. Also the FDIC's channel here: no official FDIC RSS feed was found on 2026-12-28. Comment deadlines come from comments_close_on. Checked with a shorter form of the same query. |
| `fr-ai-term` | Federal Register | federal-register | fetched 2026-12-28 | Federal Register: any agency's rules, proposals and notices that mention artificial intelligence. Full-text match, so it is noisy; the relevance step keeps only items about AI or model risk. Checked with a shorter form of the same query. |

## Gaps and candidates

- **FDIC:** no official RSS feed was found on 2026-12-28. FDIC rules reach RegLens through the Federal Register; FDIC press releases and Financial Institution Letters do not yet.
- **Not yet added:** NCUA, FinCEN, SEC, FFIEC, the Basel Committee and state regulators. Each needs its official feed confirmed and a captured fixture before it is added.
- **Federal Register AI query** is a full-text search and returns unrelated documents; the relevance step screens them out.

## Quirks handled

- OCC feeds declare Windows-1252, omit the weekday in dates, use lower-case channel element names and a relative channel link.
- The Federal Reserve SR letter feed titles items by letter number only, puts the subject in the description, and is not in date order.
- CFPB and NIST items often have empty descriptions, so classification relies on the title.
- The FSB's narrower publications feed was empty; the site-wide feed is used.
- The Federal Register API returns document types as display names ("Rule", "Proposed Rule") while its filters use codes (RULE, PRORULE).
