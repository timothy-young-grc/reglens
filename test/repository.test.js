// SPDX-License-Identifier: Apache-2.0
"use strict";

// Repository hygiene checks that keep the public text neutral and safe.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const SKIP = new Set([".git", "node_modules", "reglens-output"]);

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name)) return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : [p];
  });
}

test("no research-paper terminology in the repository", () => {
  const banned = /point[- ]of[- ]reliance|double shield|capability is not authority|structural honesty/i;
  for (const f of files(ROOT)) {
    if (f === __filename) continue;
    const text = fs.readFileSync(f, "latin1");
    assert.doesNotMatch(text, banned, path.relative(ROOT, f));
  }
});

test("no credentials or keys committed", () => {
  const secret = /sk-ant-[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}/;
  for (const f of files(ROOT)) assert.doesNotMatch(fs.readFileSync(f, "latin1"), secret, path.relative(ROOT, f));
});

test("no runtime dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(Object.keys(pkg.peerDependencies || {}), ["@anthropic-ai/sdk"]);
  assert.equal(pkg.peerDependenciesMeta["@anthropic-ai/sdk"].optional, true);
});

test("license: Apache-2.0 text, NOTICE, package field and an SPDX header in every JavaScript file", () => {
  const license = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");
  assert.match(license, /Apache License\s+Version 2\.0, January 2004/);
  assert.match(license, /END OF TERMS AND CONDITIONS/);
  assert.ok(fs.existsSync(path.join(ROOT, "NOTICE")));
  assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).license, "Apache-2.0");
  for (const f of files(ROOT).filter((f) => f.endsWith(".js"))) {
    const head = fs.readFileSync(f, "utf8").split("\n").slice(0, 2).join("\n");
    assert.match(head, /^(#!.*\n)?\/\/ SPDX-License-Identifier: Apache-2\.0$/m, path.relative(ROOT, f));
  }
});
