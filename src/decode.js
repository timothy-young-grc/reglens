// SPDX-License-Identifier: Apache-2.0
"use strict";

// Turns fetched bytes into text using the charset the server or document
// declares. The OCC's feeds, for example, are declared Windows-1252, where
// byte 0x92 is a right single quote; reading them as UTF-8 corrupts titles.

function sniffCharset(bytes, contentType) {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return "utf-8";
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
  const head = Buffer.from(bytes.subarray(0, 256)).toString("latin1");
  const decl = /<\?xml[^>]*encoding\s*=\s*["']([A-Za-z0-9._-]+)["']/i.exec(head);
  if (decl) return decl[1].toLowerCase();
  const ct = /charset\s*=\s*"?([A-Za-z0-9._-]+)/i.exec(contentType || "");
  if (ct) return ct[1].toLowerCase();
  return "utf-8";
}

// The 0x80-0x9F block of Windows-1252, which differs from ISO-8859-1.
// Undefined bytes (0x81, 0x8D, 0x8F, 0x90, 0x9D) map to the same code point,
// as the WHATWG Encoding Standard says. Decoding this ourselves avoids a bug in
// some Node 22 releases whose TextDecoder read windows-1252 as plain Latin-1.
const CP1252_HIGH = [
  0x20ac, 0x81, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021,
  0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x8d, 0x017d, 0x8f,
  0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x9d, 0x017e, 0x0178,
];

// Labels the Encoding Standard maps to windows-1252.
const CP1252_LABELS = new Set([
  "windows-1252", "cp1252", "x-cp1252", "iso-8859-1", "iso8859-1", "iso_8859-1",
  "latin1", "l1", "iso-ir-100", "ibm819", "cp819", "csisolatin1", "us-ascii",
  "ascii", "ansi_x3.4-1968", "iso_8859-1:1987", "iso88591", "8859-1",
]);

function decodeWindows1252(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    const chunk = bytes.subarray(i, i + 8192);
    const codes = new Array(chunk.length);
    for (let j = 0; j < chunk.length; j++) {
      const b = chunk[j];
      codes[j] = b >= 0x80 && b <= 0x9f ? CP1252_HIGH[b - 0x80] : b;
    }
    out += String.fromCharCode.apply(null, codes);
  }
  return out;
}

function decodeBytes(bytes, contentType) {
  const charset = sniffCharset(bytes, contentType);
  if (CP1252_LABELS.has(charset)) {
    return { text: decodeWindows1252(bytes), charset: "windows-1252" };
  }
  let decoder;
  try { decoder = new TextDecoder(charset, { fatal: false }); }
  catch { decoder = new TextDecoder("utf-8", { fatal: false }); }
  return { text: decoder.decode(bytes), charset: decoder.encoding };
}

module.exports = { sniffCharset, decodeBytes, decodeWindows1252 };
