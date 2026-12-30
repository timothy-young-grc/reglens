// SPDX-License-Identifier: Apache-2.0
"use strict";

// Text helpers shared by the feed parser, the classifier and the digest.
// No Node-only APIs, so the same code can run in a browser page.

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C",
  ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", copy: "\u00A9",
  reg: "\u00AE", trade: "\u2122", sect: "\u00A7", para: "\u00B6",
  eacute: "\u00E9", egrave: "\u00E8", aacute: "\u00E1", oacute: "\u00F3",
  uuml: "\u00FC", ouml: "\u00F6", auml: "\u00E4", ccedil: "\u00E7",
  middot: "\u00B7", bull: "\u2022", euro: "\u20AC", pound: "\u00A3",
};

function decodeEntities(input) {
  if (typeof input !== "string" || input.indexOf("&") === -1) return input;
  return input.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});/g, (whole, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 1 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "\uFFFD";
      return String.fromCodePoint(code);
    }
    const named = NAMED_ENTITIES[body] !== undefined ? NAMED_ENTITIES[body] : NAMED_ENTITIES[body.toLowerCase()];
    return named !== undefined ? named : whole;
  });
}

// Turns an HTML fragment (as found in RSS descriptions) into plain text.
function htmlToText(input) {
  if (typeof input !== "string") return "";
  let s = input
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ");
  s = decodeEntities(s);
  return collapse(s);
}

function collapse(s) {
  return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\s\u00A0]+/g, " ").trim();
}

function truncate(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "") + "\u2026";
}

// For matching quotes and terms: lower case, unify quotes and dashes, collapse spaces.
function foldForMatch(s) {
  return collapse(String(s))
    .toLowerCase()
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-");
}

module.exports = { decodeEntities, htmlToText, collapse, truncate, foldForMatch };
