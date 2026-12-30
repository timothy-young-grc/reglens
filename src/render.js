// SPDX-License-Identifier: Apache-2.0
"use strict";

// Renders a digest as Markdown (for email or a repository) or as a single
// self-contained HTML page with no scripts and no network requests.

const T = require("./taxonomy");

const HORIZON = { IMMEDIATE: "now", "30_DAYS": "within 30 days", "90_DAYS": "within 90 days", WATCH: "watch" };
const DOC = { ENFORCEMENT: "Enforcement", FINAL_RULE: "Final rule", PROPOSAL: "Proposal", GUIDANCE: "Guidance", SPEECH: "Speech", REPORT: "Report", ANNOUNCEMENT: "Announcement" };

function mdEscape(s) { return String(s || "").replace(/([\\`*_[\]<>|])/g, "\\$1"); }
function mdLink(text, url) { return url ? `[${mdEscape(text)}](${url.replace(/[()\s]/g, encodeURIComponent)})` : mdEscape(text); }

function refsText(refs) {
  const sr = (refs.sr26_2 || []).map((r) => `SR 26-2 ${r.section} ${r.name} (pp. ${r.pages})`);
  const fns = (refs.fsAiRmf || []).map((r) => r.function);
  const fs = fns.length ? [`FS AI RMF ${fns.join(", ")}`] : [];
  return [...sr, ...fs].join("; ") || "None";
}

function deadlineText(d) {
  if (!d) return "";
  return d.kind === "comments-close" ? `comments close ${d.date}` : `effective ${d.date}`;
}

function renderMarkdown(d) {
  const L = [];
  L.push(`# RegLens weekly digest: ${d.window.label}`);
  L.push("");
  if (d.note) { L.push(`> ${d.note}`); L.push(""); }
  L.push(`Window ${d.window.start.slice(0, 10)} to ${d.window.end.slice(0, 10)} (end exclusive, UTC). Built from a snapshot fetched ${d.builtFrom.fetchedAt} with the ${d.builtFrom.classifier} classifier.`);
  L.push("");
  L.push("## Week in brief");
  L.push("");
  L.push(d.brief);
  L.push("");
  L.push("## Top items");
  L.push("");
  if (!d.top.length) { L.push("Nothing in this window concerned AI or model risk."); L.push(""); }
  d.top.forEach((it, i) => {
    L.push(`### ${i + 1}. ${mdLink(it.title, it.url)}`);
    L.push("");
    const meta = [it.agency, it.published, DOC[it.documentType], `${it.urgency.toLowerCase()} priority`, it.horizon ? HORIZON[it.horizon] : null, deadlineText(it.deadline)].filter(Boolean);
    L.push(`- **When and what:** ${meta.join(" · ")}`);
    L.push(`- **Category:** ${it.categoryLabel || "none"}${it.secondary.length ? ` (also ${it.secondary.map((k) => T.category(k).label).join(", ")})` : ""}`);
    L.push(`- **Why:** ${mdEscape(it.rationale)}`);
    L.push(`- **Framework references:** ${refsText(it.references)}`);
    if (it.scopeNote) L.push(`- **Scope:** ${it.scopeNote}`);
    for (const e of it.evidence) L.push(`- **Evidence (${e.field}):** "${mdEscape(e.quote)}"${e.matched.length ? ` (matched: ${e.matched.map(mdEscape).join(", ")})` : ""}`);
    L.push("");
  });
  L.push("## Suggested review steps");
  L.push("");
  if (!d.reviewSteps.length) L.push("None this week.");
  d.reviewSteps.forEach((s, i) => L.push(`${i + 1}. ${s.step} (Prompted by: ${mdEscape(s.because)}.)`));
  L.push("");
  L.push("## Watch list");
  L.push("");
  if (!d.watch.length) L.push("Nothing to watch from this window.");
  for (const it of d.watch) L.push(`- ${mdLink(it.title, it.url)} (${it.agency}, ${it.published}${it.deadline ? `, ${deadlineText(it.deadline)}` : ""}; ${DOC[it.documentType].toLowerCase()})`);
  L.push("");
  if (d.alsoNoted.length) {
    L.push("## Also noted (governance topics without AI or model risk)");
    L.push("");
    for (const it of d.alsoNoted) L.push(`- ${mdLink(it.title, it.url)} (${it.agency}, ${it.published})`);
    L.push("");
  }
  L.push("## Coverage");
  L.push("");
  L.push(`${d.counts.inWindow} publications in the window: ${d.counts.relevant} on AI or model risk, ${d.counts.adjacent} adjacent, ${d.counts.outOfScope} out of scope. ${d.counts.undatedExcluded} undated items were excluded.`);
  L.push("");
  L.push("| Source | Read | Items in window |");
  L.push("| --- | --- | --- |");
  for (const s of d.sources) L.push(`| ${s.id} (${s.agency}) | ${s.ok ? "yes" : `no: ${mdEscape(s.error)}`} | ${s.itemsInWindow} |`);
  L.push("");
  L.push("A source that could not be read is a gap in this digest, not evidence that nothing was published.");
  L.push("");
  L.push("## Method and limits");
  L.push("");
  L.push("Items are classified from their title and summary only, not the full document. Framework references say where an item is relevant to SR 26-2 or the FS AI RMF; they are not compliance determinations. Suggested review steps are prompts for a qualified reviewer, not legal advice.");
  L.push("");
  L.push(`${d.frameworks.sr26_2.scopeNote}`);
  L.push("");
  L.push(`Digest schema ${d.schema}, RegLens ${d.engine}, input SHA-256 ${d.builtFrom.classifiedSha256}.`);
  L.push("");
  return L.join("\n");
}

function h(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function safeHref(url) { return /^https:\/\//.test(url || "") ? h(url) : null; }
function a(text, url) { const href = safeHref(url); return href ? `<a href="${href}" rel="noopener noreferrer">${h(text)}</a>` : h(text); }

function renderHtml(d) {
  const items = d.top.map((it, i) => `
    <article>
      <div class="meta"><span class="src">${h(it.agency)}</span> ${h(it.published)} · ${h(DOC[it.documentType])} · <span class="u-${h(it.urgency)}">${h(it.urgency.toLowerCase())}</span>${it.horizon ? ` · ${h(HORIZON[it.horizon])}` : ""}${it.deadline ? ` · ${h(deadlineText(it.deadline))}` : ""}</div>
      <h3>${i + 1}. ${a(it.title, it.url)}</h3>
      <p class="tag">${h(it.categoryLabel || "")}</p>
      <p>${h(it.rationale)}</p>
      <p class="refs">${h(refsText(it.references))}</p>
      ${it.scopeNote ? `<p class="scope">${h(it.scopeNote)}</p>` : ""}
      ${it.evidence.map((e) => `<blockquote>${h(e.quote)} <cite>${h(e.field)}${e.matched.length ? `: ${h(e.matched.join(", "))}` : ""}</cite></blockquote>`).join("")}
    </article>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>RegLens digest ${h(d.window.label)}</title>
<style>
  :root { color-scheme: dark light; }
  body { margin: 0; background: #0f0f0e; color: #e8e4dc; font: 16px/1.65 Georgia, "Times New Roman", serif; }
  header, main, footer { max-width: 760px; margin: 0 auto; padding: 24px; }
  header { border-bottom: 1px solid #2a2a26; }
  .brand { font-size: 22px; letter-spacing: -0.02em; }
  .kicker, .meta, .refs, cite, table, .tag { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; letter-spacing: 0.04em; }
  .kicker, .meta { color: #8a8a80; }
  .src, .tag { color: #c8a96e; text-transform: uppercase; }
  h2 { font-weight: normal; border-bottom: 1px solid #2a2a26; padding-bottom: 6px; margin-top: 40px; }
  h3 { font-weight: normal; margin: 4px 0; }
  a { color: #e8e4dc; text-decoration-color: #c8a96e; }
  article { padding: 18px 0; border-bottom: 1px solid #1e1e1c; }
  blockquote { margin: 8px 0; padding-left: 12px; border-left: 2px solid #3a3a35; color: #b8b4ac; font-style: italic; }
  .scope { color: #c8b87e; }
  .u-HIGH { color: #c87e7e; } .u-MEDIUM { color: #c8a96e; } .u-LOW { color: #7eb8b0; }
  table { border-collapse: collapse; width: 100%; } td, th { border-bottom: 1px solid #2a2a26; padding: 6px 4px; text-align: left; }
  footer { color: #6a6a60; font-size: 13px; border-top: 1px solid #1e1e1c; }
  @media (prefers-color-scheme: light) { body { background: #faf8f3; color: #1d1c19; } a { color: #1d1c19; } blockquote { color: #4a4a44; } header, h2, article, td, th, footer { border-color: #ddd8cc; } }
</style>
</head>
<body>
<header>
  <div class="brand">RegLens</div>
  <div class="kicker">AI governance digest · ${h(d.window.label)} · ${h(d.window.start.slice(0, 10))} to ${h(d.window.end.slice(0, 10))}</div>
</header>
<main>
  ${d.note ? `<p class="scope">${h(d.note)}</p>` : ""}
  <h2>Week in brief</h2>
  <p>${h(d.brief)}</p>
  <h2>Top items</h2>
  ${items || "<p>Nothing in this window concerned AI or model risk.</p>"}
  <h2>Suggested review steps</h2>
  ${d.reviewSteps.length ? `<ol>${d.reviewSteps.map((s) => `<li>${h(s.step)}</li>`).join("")}</ol>` : "<p>None this week.</p>"}
  <h2>Watch list</h2>
  ${d.watch.length ? `<ul>${d.watch.map((it) => `<li>${a(it.title, it.url)} <span class="meta">${h(it.agency)} ${h(it.published)}${it.deadline ? ` · ${h(deadlineText(it.deadline))}` : ""}</span></li>`).join("")}</ul>` : "<p>Nothing to watch from this window.</p>"}
  ${d.alsoNoted.length ? `<h2>Also noted</h2><ul>${d.alsoNoted.map((it) => `<li>${a(it.title, it.url)} <span class="meta">${h(it.agency)} ${h(it.published)}</span></li>`).join("")}</ul>` : ""}
  <h2>Coverage</h2>
  <table><tr><th>Source</th><th>Read</th><th>In window</th></tr>${d.sources.map((s) => `<tr><td>${h(s.id)}</td><td>${s.ok ? "yes" : `no: ${h(s.error)}`}</td><td>${s.itemsInWindow}</td></tr>`).join("")}</table>
  <p>A source that could not be read is a gap in this digest, not evidence that nothing was published.</p>
</main>
<footer>
  <p>Classified from titles and summaries only. References say where an item is relevant to SR 26-2 or the FS AI RMF; they are not compliance determinations. ${h(d.frameworks.sr26_2.scopeNote)}</p>
  <p>RegLens ${h(d.engine)} · input SHA-256 ${h(d.builtFrom.classifiedSha256)}</p>
</footer>
</body>
</html>
`;
}

module.exports = { renderMarkdown, renderHtml };
