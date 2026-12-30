// SPDX-License-Identifier: Apache-2.0
"use strict";

// Deterministic JSON: object keys sorted, two-space indent, trailing newline.
// Used for every file RegLens writes, so the same inputs give the same bytes.

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) if (v[k] !== undefined) out[k] = sortKeys(v[k]);
    return out;
  }
  return v;
}

function stableStringify(v) { return JSON.stringify(sortKeys(v), null, 2) + "\n"; }

module.exports = { stableStringify, sortKeys };
