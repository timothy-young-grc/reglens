// SPDX-License-Identifier: Apache-2.0
"use strict";

// A small, strict-enough XML reader for RSS 2.0, RSS 1.0 (RDF) and Atom.
// It builds a plain element tree. It does not resolve external entities or
// DTDs (so it cannot be made to read local files or the network), and it
// enforces limits on size, depth and element count.

const { decodeEntities } = require("./text");

const LIMITS = { maxBytes: 8 * 1024 * 1024, maxDepth: 64, maxElements: 200000 };

class XmlError extends Error {}

function parseXml(text, limits = LIMITS) {
  if (typeof text !== "string") throw new XmlError("XML input must be a string");
  if (text.length > limits.maxBytes) throw new XmlError("XML input exceeds size limit");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  const root = { name: "#document", attrs: {}, children: [], text: "" };
  const stack = [root];
  let count = 0;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const lt = text.indexOf("<", i);
    if (lt === -1) { appendText(stack, text.slice(i)); break; }
    if (lt > i) appendText(stack, text.slice(i, lt));

    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end === -1) throw new XmlError("Unterminated comment");
      i = end + 3; continue;
    }
    if (text.startsWith("<![CDATA[", lt)) {
      const end = text.indexOf("]]>", lt + 9);
      if (end === -1) throw new XmlError("Unterminated CDATA section");
      top(stack).text += text.slice(lt + 9, end);
      i = end + 3; continue;
    }
    if (text.startsWith("<?", lt)) {
      const end = text.indexOf("?>", lt + 2);
      if (end === -1) throw new XmlError("Unterminated processing instruction");
      i = end + 2; continue;
    }
    if (text.startsWith("<!", lt)) {
      // DOCTYPE or other declaration: skip, including an internal subset. Never expanded.
      let depth = 0; let j = lt + 2;
      for (; j < n; j++) {
        const c = text[j];
        if (c === "[") depth++;
        else if (c === "]") depth--;
        else if (c === ">" && depth <= 0) break;
      }
      if (j >= n) throw new XmlError("Unterminated declaration");
      i = j + 1; continue;
    }

    const gt = findTagEnd(text, lt + 1);
    if (gt === -1) throw new XmlError("Unterminated tag");
    const raw = text.slice(lt + 1, gt);
    i = gt + 1;

    if (raw[0] === "/") {
      const name = raw.slice(1).trim();
      // Close the nearest matching element; tolerate stray end tags.
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].name === name) { stack.length = k; break; }
      }
      continue;
    }

    const selfClosing = raw.endsWith("/");
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const m = /^([^\s/>]+)([\s\S]*)$/.exec(body.trim());
    if (!m) throw new XmlError("Malformed tag");
    const el = { name: m[1], attrs: parseAttrs(m[2]), children: [], text: "" };
    if (++count > limits.maxElements) throw new XmlError("Too many elements");
    top(stack).children.push(el);
    if (!selfClosing) {
      if (stack.length > limits.maxDepth) throw new XmlError("XML nested too deeply");
      stack.push(el);
    }
  }
  if (root.children.length === 0) throw new XmlError("No root element");
  return root.children[0];
}

function top(stack) { return stack[stack.length - 1]; }

function appendText(stack, s) {
  top(stack).text += decodeEntities(s);
}

function findTagEnd(text, from) {
  let quote = null;
  for (let j = from; j < text.length; j++) {
    const c = text[j];
    if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === ">") return j;
  }
  return -1;
}

function parseAttrs(s) {
  const attrs = {};
  const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(s))) attrs[m[1]] = decodeEntities(m[3] !== undefined ? m[3] : m[4]);
  return attrs;
}

// Local name without a namespace prefix ("dc:creator" -> "creator").
function local(name) {
  const c = name.indexOf(":");
  return c === -1 ? name : name.slice(c + 1);
}

function child(el, name) {
  return el.children.find((c) => c.name === name || local(c.name) === name) || null;
}

function childrenNamed(el, name) {
  return el.children.filter((c) => c.name === name || local(c.name) === name);
}

// Text content of an element including its descendants, in document order.
function textOf(el) {
  if (!el) return "";
  let s = el.text;
  for (const c of el.children) s += textOf(c);
  return s;
}

module.exports = { parseXml, XmlError, child, childrenNamed, textOf, local, LIMITS };
