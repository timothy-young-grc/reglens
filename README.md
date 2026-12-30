# RegLens

A weekly AI governance digest for banks, built from regulators' own feeds, where every classification shows the words that produced it.

RegLens reads official feeds from the Federal Reserve, OCC, CFPB, FSB, NIST and the Federal Register, decides which publications concern AI or model risk, maps each one to the sections of SR 26-2 and the functions of the FS AI RMF it is relevant to, and writes a reproducible weekly digest in Markdown, HTML and JSON.

> **Status:** prototype (v0.2.0). Not legal advice and not a compliance determination. See [Limits](#limits).

## What a digest entry looks like

From [`examples/demo-digest.md`](examples/demo-digest.md) (a demonstration built from the labelled test set, which mixes public and synthetic items):

```text
### 1. Agencies issue guidance on validation of vendor-provided AI models
- When and what: OCC · 2026-12-21 · Guidance · high priority · now
- Category: Validation and monitoring (also Third-party and vendor risk)
- Why: In scope because of "AI" in the title. Filed under Validation and monitoring because of "validation" in the title.
- Framework references: SR 26-2 V Model Validation and Monitoring (pp. 7-10); FS AI RMF Measure
- Evidence (title): "Agencies issue guidance on validation of vendor-provided AI models" (matched: AI, validation, vendor)
```

A digest built from real feed items is in [`examples/digest-2026-W51.md`](examples/digest-2026-W51.md) and [`.html`](examples/digest-2026-W51.html).

## What it does

| | RegLens |
|---|---|
| **Sources** | Only regulators' own feeds and the Federal Register API. Each URL records whether it was fetched or found on the agency's feed index, and when. Off-list hosts and redirects to them are refused. |
| **Evidence** | Every category and relevance decision carries the exact text that triggered it, and tests check that every quote is verbatim from the item. |
| **Citations** | SR 26-2 sections and FS AI RMF functions come from one reviewed table. No classifier, including the optional model-based one, can cite a section that does not exist. |
| **Scope** | Flags generative and agentic AI items with SR 26-2's own scope exclusion (footnote 3, p. 3), because that gap is where banks most need guidance. |
| **Coverage** | The digest lists every source it could not read. A missing item is never silently treated as "nothing published". |
| **Reproducibility** | The same snapshot gives byte-identical output; each digest records the SHA-256 of its input. CI rebuilds the examples and fails on any difference. |
| **Measured** | The rules classifier is scored on a labelled set of 40 items ([report](docs/eval-report.md)): 100% relevance, 92.6% primary category. |
| **Offline by default** | No dependencies, no API key, no network in tests. Claude is an optional, pluggable second classifier with a verified-quote check and an automatic fallback. |

The closest open-source projects, [ai-regulation-tracker](https://github.com/brianpelow/ai-regulation-tracker) and [regulatory-change-radar](https://github.com/tidaaartorhem/regulatory-change-radar), also digest US bank regulators, and the second also keeps keyword evidence and reports failed sources. Neither maps items to SR 26-2 or the FS AI RMF, checks quotes against the source text, or publishes a labelled evaluation. The full comparison, including commercial platforms, is in [docs/comparison.md](docs/comparison.md).

## Quickstart

Requires Node.js 22.13 or later. No dependencies.

```sh
git clone https://github.com/timothy-young-grc/reglens.git && cd reglens
npm test                                   # 50 tests, offline
node bin/reglens.js sources --check        # confirm every feed answers from your network
node bin/reglens.js run --week 2026-W51    # fetch, classify, write reglens-output/2026-W51/
```

Step by step:

```sh
node bin/reglens.js fetch --out snapshot.json
node bin/reglens.js classify snapshot.json --out classified.json
node bin/reglens.js digest classified.json --week 2026-W51 --format md   # or html, json
node bin/reglens.js explain classified.json <item-id>                    # one item's full reasoning
node bin/reglens.js eval                                                 # score the classifier
```

Exit codes: `0` success, `1` finished but at least one source failed (the digest says which), `2` usage or input error.

If you reach the internet through a proxy, Node's built-in `fetch` needs `NODE_USE_ENV_PROXY=1` (Node 24) to use `HTTPS_PROXY`. Set `REGLENS_CONTACT` to add a contact address to the User-Agent if a site asks for one.

## Using Claude as the classifier (optional)

```sh
npm install --no-save @anthropic-ai/sdk
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
node bin/reglens.js classify snapshot.json --classifier anthropic --out classified.json
```

Defaults: model `claude-opus-5-6` (`REGLENS_MODEL` to change), effort `medium` (`REGLENS_EFFORT`), structured JSON output, and Anthropic's server-side refusal fallback. Claude Opus 5.6 requires your organization to have 30-day data retention; under zero data retention, set `REGLENS_MODEL=claude-opus-5-5`.

The model chooses relevance and categories and quotes the item as evidence. RegLens then checks every quote against the item text, drops any it cannot find, and falls back to the rules result when the primary category has no verified quote, when the model refuses, or when the output fails validation. References always come from the taxonomy table. The fallback and its reason are recorded on the item.

Any other classifier plugs in the same way: `--classifier ./my-classifier.js`, where the module exports `classify(item)` returning `{ relevance, primary, secondary, urgency, rationale, evidence: [{ quote }] }`. Its output passes through the same checks.

## Weekly pipeline

[`.github/workflows/weekly-digest.yml`](.github/workflows/weekly-digest.yml) runs every Monday at 13:00 UTC (and on demand), builds last week's digest and uploads it as a workflow artifact. It uses Claude only if an `ANTHROPIC_API_KEY` repository secret exists. Nothing is committed, emailed or posted.

## How it works

```text
official feeds ──> fetch ──> snapshot.json ──> classify ──> classified.json ──> digest ──> .md / .html / .json
 (allow-listed     (charset,   (normalized,      (rules or     (evidence and      (window, ranking,
  hosts only)       limits,     deduplicated,     Claude, then   references per     coverage, input
                    retries)    sorted)           checks)        item)              hash)
```

- **Feeds:** RSS 2.0, RSS 1.0 and Atom through a small built-in XML reader that never expands DTDs or external entities; Federal Register JSON. Handles the real quirks found while building this: the OCC's Windows-1252 encoding and weekday-less dates, the Federal Reserve's SR letter feed whose titles are only letter numbers, empty descriptions, HTML in CDATA.
- **Relevance:** `ai`, `model-risk`, `adjacent` (strong governance terms, no AI) or `out-of-scope`. Only the first two reach "Top items".
- **Categories:** ten, from the original RegLens design, defined in [`src/taxonomy.js`](src/taxonomy.js) and documented in [docs/taxonomy.md](docs/taxonomy.md).
- **Urgency and horizon:** from the document type (enforcement, final rule, guidance, proposal, report, speech) and, where available, the comment deadline or effective date.

Sources and their known quirks: [docs/sources.md](docs/sources.md). Design notes and the case for or against merging with Decision Authority Assurance: [docs/design.md](docs/design.md).

## Limits

- Classifies from titles and summaries, not the full document. A short or empty summary limits what it can see.
- The labelled set is small, was visible during development and mixes public with synthetic items. Treat the scores as a regression floor, not an accuracy claim.
- References say where an item is *relevant to* SR 26-2 or the FS AI RMF. They are not findings that anything complies or fails to comply.
- FS AI RMF mapping is at the function level. Per-function control-objective counts come from a secondary summary and should be checked against the Risk and Control Matrix.
- The FDIC is covered through the Federal Register only; no official FDIC RSS feed was found.
- The examples were built from feed captures, not a live run.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md). Changes: [CHANGELOG.md](CHANGELOG.md).

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
