// SPDX-License-Identifier: Apache-2.0
"use strict";

// Regenerates examples/ and docs/eval-report.md from the test fixtures.
// Deterministic: CI rebuilds these and fails if they differ from the commit.

const fs = require("node:fs");
const path = require("node:path");
const { fixtureSnapshot } = require("../test/helpers");
const { loadClassifier, classifySnapshot } = require("../src/classify");
const { buildDigest } = require("../src/digest");
const { renderMarkdown, renderHtml } = require("../src/render");
const { stableStringify } = require("../src/stable-json");
const { runEval, formatEval, loadLabelled } = require("../src/eval");
const { makeSnapshot } = require("../src/fetch");
const { taxonomyDoc, sourcesDoc } = require("./docs");

const ROOT = path.join(__dirname, "..");
const out = (p, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };

(async () => {
  const rules = await loadClassifier("rules");
  const snap = await fixtureSnapshot();
  const classified = await classifySnapshot(snap, rules);
  const digest = buildDigest(classified, { week: "2026-W51" });
  out("examples/snapshot.json", stableStringify(snap));
  out("examples/classified.json", stableStringify(classified));
  out("examples/digest-2026-W51.json", stableStringify(digest));
  out("examples/digest-2026-W51.md", renderMarkdown(digest));
  out("examples/digest-2026-W51.html", renderHtml(digest));
  out("docs/eval-report.md", formatEval(await runEval(rules)));
  out("docs/taxonomy.md", taxonomyDoc());
  out("docs/sources.md", sourcesDoc());

  // Demonstration digest over the labelled set, which mixes public and
  // synthetic items. Labelled as such in the digest itself.
  const set = loadLabelled();
  const demoItems = set.items.map((it) => ({
    id: `eval-${it.id}`, source: it.source, agency: it.agency, title: it.title, url: "", published: it.published,
    summary: it.summary, categories: [], documentType: null, commentsCloseOn: null, effectiveOn: null,
  }));
  const demoSnap = makeSnapshot({ fetchedAt: "2026-12-28T00:00:00.000Z", sources: [{ id: "eval-labelled-set", agency: "mixed", url: "eval/labelled.json", ok: true, itemCount: demoItems.length, undated: 0, error: null }], items: demoItems });
  const demo = buildDigest(await classifySnapshot(demoSnap, rules), {
    since: "2026-12-01", until: "2026-12-25",
    note: "Demonstration only. Built from eval/labelled.json, which mixes public titles with synthetic items invented for testing. It is not a real period of regulatory activity, and synthetic items have no links.",
  });
  out("examples/demo-digest.md", renderMarkdown(demo));
  out("examples/demo-digest.html", renderHtml(demo));
  process.stdout.write("examples/ and generated docs rebuilt\n");
})().catch((e) => { process.stderr.write(`${e.stack}\n`); process.exitCode = 1; });
