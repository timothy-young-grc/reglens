# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/). Before 1.0, minor versions may change file formats.

## [0.2.0] - Unreleased

Rebuilt from the 0.1.0 prototype as a command-line tool and library.

### Added
- Live sources: 12 official feeds and API queries (Federal Reserve press releases, enforcement, SR letters and speeches; OCC bulletins, news and speeches; CFPB newsroom; FSB; NIST; Federal Register rules from the four US banking agencies and an AI full-text query). Each records how and when its URL was confirmed. `reglens sources --check` re-verifies them.
- Fetcher with host allow-list, redirect check, charset detection (including Windows-1252), size and time limits, one retry on server errors, and per-source failure reporting.
- Built-in XML reader for RSS 2.0, RSS 1.0 and Atom that does not expand DTDs or external entities.
- Rules classifier with relevance gate, ten categories, document type, urgency, horizon and comment or effective deadlines. Every conclusion carries verbatim evidence.
- Optional Claude classifier through the official SDK, with structured output, explicit effort, server-side refusal fallback, verified quotes and automatic fallback to rules.
- Pluggable custom classifiers held to the same checks.
- SR 26-2 section table (with pages) and FS AI RMF function table as the only source of references, plus SR 26-2's generative and agentic AI scope note.
- Weekly digest in Markdown, self-contained HTML (Content Security Policy, no scripts) and JSON, with coverage table and input hash.
- Labelled evaluation set of 40 items and `reglens eval`.
- 51 offline tests, CI on Node 22 and 24 with a reproducibility check, and a scheduled weekly digest workflow.

### Changed
- Licensed under the Apache License 2.0, with an SPDX identifier in every source file and a NOTICE file.
- Category `GENERATIVE_AI_CARVEOUT` renamed `GENERATIVE_AI`.
- Mock regulatory items replaced by real feeds; the model is no longer required.

## [0.1.0] - 2026-06-07
- Prototype single-page React app: five mock regulatory items, ten-category framework, per-item model analysis and a model-written weekly digest.
