# How RegLens compares

Checked on 2026-12-30 with GitHub repository search (about 20 queries on regulatory change monitoring, horizon scanning, SR 26-2, SR 11-7, NIST AI RMF and US bank regulators) and web searches for commercial platforms. Descriptions come from each project's README or product page as read on that date; where a page does not describe something, this page says so rather than guessing. Corrections are welcome.

## Open-source projects

| Project | Regulators | Classification | Framework mapping | Evidence and checks |
| --- | --- | --- | --- | --- |
| **RegLens** | Fed, OCC, CFPB, FSB, NIST; FDIC and others through the Federal Register | Rules (offline) or Claude, pluggable | SR 26-2 sections with pages; FS AI RMF functions | Verbatim quotes checked by tests; failed sources reported; reproducible output; labelled evaluation |
| [ai-regulation-tracker](https://github.com/brianpelow/ai-regulation-tracker) | OCC, Fed, CFPB, FDIC, SEC, FCA, ECB, EU AI Act | Not described | None named | Nightly digest to GitHub Discussions with "Engineering Implication" sections; tests exist but are not described |
| [regulatory-change-radar](https://github.com/tidaaartorhem/regulatory-change-radar) | 17 US and Canadian regulators; most by scraping | Keyword scoring against a 29-control taxonomy, optional gated LLM | NIST CSF 2.0, OSFI B-13, NYDFS Part 500, NAIC, PCI DSS, SOC 2 | Keyword evidence per mapping; failed sources reported; 63 tests; no accuracy figures |
| [grcx](https://github.com/grcx-dev/grcx) | BoE, FCA, MAS, SEC, ESMA | LLM (several back ends) | ISO 27001, FCA SYSC, MAS TRM, NIST CSF, BCBS 239, SOC 2 | Hash-chained audit log; human override; no citation check described |
| [reg-change-engine](https://astew24.github.io/reg-change-engine/) | Federal Register, day over day | Zero-shot NLI model into 11 domains | None | Word-level diffs; its page says its scores are not measured accuracy |
| [AI-MRG-Framework](https://github.com/abiroland/AI-MRG-Framework) | Not a tracker | Not applicable | SR 26-2, ECOA/Reg B, NIST AI RMF | Model inventory, tiering and validation toolkit; complementary rather than overlapping |

Smaller projects found in the same searches (for example compliance-sentinel, governance-pulse, Regulatory-Radar and several "regulatory change monitoring" proofs of concept) cover the EU, UK or general compliance, or describe no method.

## Commercial platforms

Regulatory change management is an established commercial category. Wolters Kluwer Compliance Intelligence, AscentAI, CUBE, Bloomberg Regology, Corlytics, Vixio and others monitor regulators, summarize and tag changes with AI, and map them to a firm's own obligations, policies and controls inside a workflow. They are enterprise products sold to compliance departments; none of the pages read for this comparison names SR 26-2 or the FS AI RMF as a mapping target or says how a classification can be checked against the source text.

RegLens does not compete with them on breadth, obligation management or workflow.

## Where RegLens is different

- **Its question is narrow.** It asks whether a publication bears on AI or model risk at a US bank, and where in SR 26-2 and the FS AI RMF.
- **Its citations cannot be invented.** References come from a fixed table checked against the source documents, never from a model.
- **Its evidence is verified.** Every quote is checked to be verbatim from the item, by tests and at run time for model output.
- **It is measured.** A labelled set and `reglens eval` give a score that any change has to keep.
- **It flags the SR 26-2 scope gap.** Generative and agentic AI items carry the guidance's own footnote 3 exclusion.
- **It is easy to audit.** No dependencies, under 2,000 lines of code, deterministic output.

## Where it is weaker

- It reads titles and summaries, not full documents, and does not diff rule text.
- It covers fewer regulators than regulatory-change-radar or ai-regulation-tracker, and the FDIC only through the Federal Register.
- Its labelled set is small and partly synthetic.
- It has no delivery (email, Slack, Discussions) and no hosted interface; the weekly workflow produces files.
