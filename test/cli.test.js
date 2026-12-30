// SPDX-License-Identifier: Apache-2.0
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const BIN = path.join(__dirname, "..", "bin", "reglens.js");
const EX = path.join(__dirname, "..", "examples");
const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", env: { ...process.env, ANTHROPIC_API_KEY: "" } });

test("cli: help, version and source list", () => {
  assert.equal(run("--help").status, 0);
  assert.match(run("--version").stdout, /^\d+\.\d+\.\d+\n$/);
  const list = run("sources");
  assert.equal(list.status, 0);
  assert.match(list.stdout, /occ-bulletins/);
  assert.equal(JSON.parse(run("sources", "--json").stdout).length >= 10, true);
});

test("cli: classify and digest the committed example reproduce the committed output", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reglens-"));
  const cls = path.join(dir, "classified.json");
  assert.equal(run("classify", path.join(EX, "snapshot.json"), "--out", cls).status, 0);
  assert.equal(fs.readFileSync(cls, "utf8"), fs.readFileSync(path.join(EX, "classified.json"), "utf8"));
  const md = run("digest", cls, "--week", "2026-W51");
  assert.equal(md.status, 0);
  assert.equal(md.stdout, fs.readFileSync(path.join(EX, "digest-2026-W51.md"), "utf8"));
  const html = run("digest", cls, "--week", "2026-W51", "--format", "html");
  assert.equal(html.stdout, fs.readFileSync(path.join(EX, "digest-2026-W51.html"), "utf8"));
  const id = JSON.parse(fs.readFileSync(cls, "utf8")).items[0].id;
  assert.equal(JSON.parse(run("explain", cls, id).stdout).id, id);
});

test("cli: usage errors exit 2", () => {
  assert.equal(run("frobnicate").status, 2);
  assert.equal(run("digest").status, 2);
  assert.equal(run("digest", path.join(EX, "classified.json"), "--week", "nope").status, 2);
  assert.equal(run("digest", path.join(EX, "snapshot.json"), "--week", "2026-W51").status, 2);
  assert.equal(run("classify", "/does/not/exist.json").status, 2);
  assert.equal(run("fetch", "--source", "nope").status, 2);
  assert.equal(run("digest", "--bogus-flag").status, 2);
});

test("cli: eval prints the report", () => {
  const r = run("eval");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Primary category, in-scope items/);
});
