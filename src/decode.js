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

function decodeBytes(bytes, contentType) {
  const charset = sniffCharset(bytes, contentType);
  let decoder;
  try { decoder = new TextDecoder(charset, { fatal: false }); }
  catch { decoder = new TextDecoder("utf-8", { fatal: false }); }
  return { text: decoder.decode(bytes), charset: decoder.encoding };
}

module.exports = { sniffCharset, decodeBytes };
