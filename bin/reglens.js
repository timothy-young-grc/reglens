#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { SOURCES, selectSources } = require("../src/sources");
const { buildSnapshot, fetchSource, describeError } = require("../src/fetch");
const { loadClassifier, classifySnapshot } = require("../src/classify");
const { buildDigest } = require("../src/digest");
const { renderMarkdown, renderHtml } = require("../src/render");
const { stableStringify } = require("../src/stable-json");
const { isoWeekLabel } = require("../src/dates");
const { runEval, formatEval } = require("../src/eval");

const VERSION = require("../package.json").version;
const EXIT = { OK: 0, PARTIAL: 1, USAGE: 2 };

const HELP = `RegLens ${VERSION}: official regulator feeds -> SR 26-2 / FS AI RMF classification -> weekly digest

Usage:
  reglens sources [--check] [--json]              List sources; --check fetches each one now
  reglens fetch [--source ID ...] [--out FILE]    Fetch all (or some) sources into a snapshot
  reglens classify SNAPSHOT [--classifier NAME] [--out FILE]
                                                  NAME: rules (default), anthropic, or ./module.js
  reglens digest CLASSIFIED (--week 2026-W51 | --since YYYY-MM-DD --until YYYY-MM-DD)
                 [--format md|json|html] [--out FILE]
  reglens run [--week W] [--classifier NAME] [--out-dir DIR]
                                                  fetch + classify + digest (md, html, json)
  reglens explain CLASSIFIED ITEM_ID              Show one item's classification and evidence
  reglens eval [--classifier NAME]                Score a classifier on the labelled set

Exit codes: 0 success; 1 finished but one or more sources failed; 2 usage or input error.
`;

function read(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (e) { throw usage(`Cannot read ${file}: ${e.message}`); }
}
function usage(msg) { const e = new Error(msg); e.exit = EXIT.USAGE; return e; }
function write(out, text) { if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, text); } else process.stdout.write(text); }
function failedCount(snapshot) { return snapshot.sources.filter((s) => !s.ok).length; }

function render(digest, format) {
  if (format === "json") return stableStringify(digest);
  if (format === "html") return renderHtml(digest);
  if (format === "md" || !format) return renderMarkdown(digest);
  throw usage(`Unknown format: ${format}`);
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") { process.stdout.write(HELP); return EXIT.OK; }
  if (cmd === "--version") { process.stdout.write(`${VERSION}\n`); return EXIT.OK; }

  const { values: o, positionals: p } = parseArgs({
    args: rest, allowPositionals: true, strict: true,
    options: {
      check: { type: "boolean" }, json: { type: "boolean" }, source: { type: "string", multiple: true },
      out: { type: "string" }, "out-dir": { type: "string" }, classifier: { type: "string" },
      week: { type: "string" }, since: { type: "string" }, until: { type: "string" },
      format: { type: "string" }, timeout: { type: "string" }, top: { type: "string" },
    },
  });
  const timeoutMs = o.timeout ? Number(o.timeout) : undefined;

  switch (cmd) {
    case "sources": {
      if (!o.check) {
        if (o.json) write(null, stableStringify(SOURCES));
        else for (const s of SOURCES) process.stdout.write(`${s.id.padEnd(18)} ${s.agency.padEnd(17)} ${s.checked.how} ${s.checked.on}  ${s.name}\n`);
        return EXIT.OK;
      }
      let bad = 0;
      for (const s of selectSources(o.source)) {
        try { const { feed } = await fetchSource(s, { timeoutMs }); process.stdout.write(`ok    ${s.id}: ${feed.format}, ${feed.items.length} items\n`); }
        catch (e) { bad++; process.stdout.write(`FAIL  ${s.id}: ${describeError(e)}\n`); }
      }
      return bad ? EXIT.PARTIAL : EXIT.OK;
    }
    case "fetch": {
      const snap = await buildSnapshot(selectSources(o.source), { timeoutMs });
      write(o.out, stableStringify(snap));
      for (const s of snap.sources) if (!s.ok) process.stderr.write(`warning: ${s.id} failed: ${s.error}\n`);
      return failedCount(snap) ? EXIT.PARTIAL : EXIT.OK;
    }
    case "classify": {
      if (!p[0]) throw usage("classify needs a snapshot file");
      const snap = read(p[0]);
      if (snap.schema !== "reglens.snapshot/1") throw usage("Not a RegLens snapshot");
      const classifier = await loadClassifier(o.classifier);
      write(o.out, stableStringify(await classifySnapshot(snap, classifier)));
      return EXIT.OK;
    }
    case "digest": {
      if (!p[0]) throw usage("digest needs a classified file");
      const classified = read(p[0]);
      if (classified.schema !== "reglens.classified/1") throw usage("Not a RegLens classified file");
      let digest;
      try { digest = buildDigest(classified, { week: o.week, since: o.since, until: o.until, top: o.top ? Number(o.top) : undefined }); }
      catch (e) { throw usage(e.message); }
      write(o.out, render(digest, o.format));
      return EXIT.OK;
    }
    case "run": {
      const week = o.week || isoWeekLabel(new Date(Date.now() - 7 * 86400000).toISOString());
      const dir = o["out-dir"] || path.join("reglens-output", week);
      const snap = await buildSnapshot(SOURCES, { timeoutMs });
      const classified = await classifySnapshot(snap, await loadClassifier(o.classifier));
      const digest = buildDigest(classified, { week });
      write(path.join(dir, "snapshot.json"), stableStringify(snap));
      write(path.join(dir, "classified.json"), stableStringify(classified));
      write(path.join(dir, "digest.json"), stableStringify(digest));
      write(path.join(dir, "digest.md"), renderMarkdown(digest));
      write(path.join(dir, "digest.html"), renderHtml(digest));
      process.stdout.write(`Wrote ${dir}: ${digest.counts.relevant} relevant of ${digest.counts.inWindow} in ${week}; ${digest.counts.sourcesFailed} source(s) failed.\n`);
      return failedCount(snap) ? EXIT.PARTIAL : EXIT.OK;
    }
    case "explain": {
      if (!p[0] || !p[1]) throw usage("explain needs a classified file and an item id");
      const it = read(p[0]).items.find((x) => x.id === p[1]);
      if (!it) throw usage(`No item with id ${p[1]}`);
      write(null, stableStringify(it));
      return EXIT.OK;
    }
    case "eval": {
      const result = await runEval(await loadClassifier(o.classifier));
      write(null, o.json ? stableStringify(result) : formatEval(result));
      return EXIT.OK;
    }
    default:
      throw usage(`Unknown command: ${cmd}\n\n${HELP}`);
  }
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => {
  process.stderr.write(`reglens: ${err.message}\n`);
  process.exitCode = EXIT.USAGE;
});
