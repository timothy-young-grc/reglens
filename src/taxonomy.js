// SPDX-License-Identifier: Apache-2.0
"use strict";

// The governance taxonomy. Ten categories, each with:
//   - signals: terms the rules classifier looks for (weight 3 = strong, 1 = weak);
//   - references: where the category touches SR 26-2 and the FS AI RMF.
//
// References say "relevant to", never "complies with". SR 26-2 section names
// and pages are from the attachment, "Revised Guidance on Model Risk
// Management" (April 17, 2026), checked 2026-12-28. Every classifier, the
// optional model-based one included, takes references from this table only,
// so a classification cannot cite a section that does not exist.

const SR26_2 = {
  id: "SR 26-2",
  title: "Revised Guidance on Model Risk Management",
  issued: "2026-04-17",
  url: "https://www.federalreserve.gov/supervisionreg/srletters/SR2602.htm",
  attachment: "https://www.federalreserve.gov/supervisionreg/srletters/SR2602a1.pdf",
  supersedes: ["SR 11-7", "SR 21-8"],
  sections: {
    "I": { name: "Introduction", pages: "1" },
    "II": { name: "Purpose and Scope", pages: "2-3" },
    "III": { name: "Overview of Model Risk and Model Risk Management", pages: "3-5" },
    "IV": { name: "Model Development and Model Use", pages: "5-7" },
    "V": { name: "Model Validation and Monitoring", pages: "7-10" },
    "VI": { name: "Governance and Controls", pages: "10-11" },
    "VII": { name: "Vendor and Other Third-Party Products", pages: "11-12" },
  },
  scopeNote: "SR 26-2 footnote 3 (p. 3) places generative AI and agentic AI models outside its scope. Items about them are relevant to model risk practice but are not covered by SR 26-2 itself.",
};

const FS_AI_RMF = {
  id: "FS AI RMF",
  title: "Financial Services AI Risk Management Framework v1.0",
  publisher: "Cyber Risk Institute with the FSSCC AI Executive Oversight Group; released with Treasury on 2026-02-19",
  url: "https://cyberriskinstitute.org/artificial-intelligence-risk-management/",
  functions: {
    GOVERN: { name: "Govern", controlObjectives: 81 },
    MAP: { name: "Map", controlObjectives: 47 },
    MEASURE: { name: "Measure", controlObjectives: 59 },
    MANAGE: { name: "Manage", controlObjectives: 43 },
  },
  note: "230 control objectives aligned to the NIST AI RMF functions. Per-function counts are from a secondary summary and should be checked against the Risk and Control Matrix before being quoted. RegLens maps to functions, not yet to individual control objectives.",
};

// Terms that make an item about AI, or about model risk. Case-insensitive
// unless noted. "AI" is matched as an upper-case word so "ai" inside other
// words or "Ai" in names do not count.
const AI_SIGNALS = [
  { re: /\bAI\b/, term: "AI" },
  { re: /\bartificial intelligence\b/i, term: "artificial intelligence" },
  { re: /\bmachine[- ]learning\b/i, term: "machine learning" },
  { re: /\bgenerative\b/i, term: "generative" },
  { re: /\blarge language models?\b/i, term: "large language model" },
  { re: /\bLLMs?\b/, term: "LLM" },
  { re: /\bagentic\b/i, term: "agentic" },
  { re: /\bAI agents?\b/i, term: "AI agent" },
  { re: /\bfoundation models?\b/i, term: "foundation model" },
  { re: /\bdeepfakes?\b/i, term: "deepfake" },
  { re: /\bchatbots?\b/i, term: "chatbot" },
  { re: /\bautomated (decision|underwriting|valuation)/i, term: "automated decision" },
  { re: /\balgorithm(s|ic)?\b/i, term: "algorithm" },
  { re: /\bneural network/i, term: "neural network" },
  { re: /\b(super ?intelligence|superintelligence)\b/i, term: "superintelligence" },
];

const MODEL_RISK_SIGNALS = [
  { re: /\bmodel risk\b/i, term: "model risk" },
  { re: /\bmodel (validation|governance|inventory|management)\b/i, term: "model governance" },
  { re: /\bSR 26-2\b/, term: "SR 26-2" },
  { re: /\bSR 11-7\b/, term: "SR 11-7" },
  { re: /\bOCC (bulletin )?2011-12\b/i, term: "OCC 2011-12" },
  { re: /\bmodels?\b.{0,40}\b(quantitative|statistical)\b/i, term: "quantitative model" },
];

const CATEGORIES = [
  {
    key: "MODEL_CLASSIFICATION", label: "Model classification and scope",
    description: "How AI and models are defined, scoped, tiered or classified by guidance.",
    signals: [
      { re: /\bdefinition of (a )?(model|artificial intelligence|AI)\b/i, term: "definition of model/AI", weight: 3 },
      { re: /\b(risk[- ]tier(ing|s)?|tiering|materiality)\b/i, term: "tiering", weight: 3 },
      { re: /\bscope\b/i, term: "scope", weight: 1 },
      { re: /\bclassif(y|ication|ied)\b/i, term: "classification", weight: 1 },
      { re: /\b(lexicon|taxonomy|terminology)\b/i, term: "lexicon", weight: 2 },
      { re: /\bmodel risk management\b/i, term: "model risk management", weight: 2 },
    ],
    references: { sr26_2: ["II", "III"], fsAiRmf: ["MAP"] },
    reviewStep: "Check whether the item changes what your inventory treats as a model or AI use case, or how it is tiered.",
  },
  {
    key: "VALIDATION_REQUIREMENTS", label: "Validation and monitoring",
    description: "Independent validation, testing, effective challenge, outcomes analysis and ongoing monitoring.",
    signals: [
      { re: /\bvalidat(e|ion|ing)\b/i, term: "validation", weight: 3 },
      { re: /\beffective challenge\b/i, term: "effective challenge", weight: 3 },
      { re: /\b(back-?testing|benchmark(ing)?|outcomes? analysis)\b/i, term: "outcomes testing", weight: 3 },
      { re: /\b(ongoing|performance) monitoring\b/i, term: "ongoing monitoring", weight: 3 },
      { re: /\b(test(ing)?|evaluat(e|ion)|assess(ment)?)\b/i, term: "testing/evaluation", weight: 1 },
      { re: /\b(drift|robustness|accuracy)\b/i, term: "performance", weight: 1 },
    ],
    references: { sr26_2: ["V"], fsAiRmf: ["MEASURE"] },
    reviewStep: "Compare the item's expectations with your validation and monitoring standards for affected models.",
  },
  {
    key: "ACCOUNTABILITY_STRUCTURE", label: "Accountability and oversight",
    description: "Board and senior management oversight, roles, human review and escalation.",
    signals: [
      { re: /\bhuman (oversight|review|in the loop|-in-the-loop)\b/i, term: "human oversight", weight: 3 },
      { re: /\b(board of directors|senior management)\b/i, term: "board/senior management", weight: 3 },
      { re: /\broles and responsibilities\b/i, term: "roles and responsibilities", weight: 3 },
      { re: /\baccountab(le|ility)\b/i, term: "accountability", weight: 2 },
      { re: /\b(governance|oversight)\b/i, term: "governance", weight: 1 },
      { re: /\b(escalat(e|ion)|approv(al|e)|sign-?off)\b/i, term: "approval/escalation", weight: 1 },
    ],
    references: { sr26_2: ["VI"], fsAiRmf: ["GOVERN"] },
    reviewStep: "Confirm who owns the affected decisions and that review and escalation are documented, not assumed.",
  },
  {
    key: "THIRD_PARTY_RISK", label: "Third-party and vendor risk",
    description: "Vendor and third-party models, service providers, outsourcing and bank-fintech arrangements.",
    signals: [
      { re: /\bthird[- ]part(y|ies)\b/i, term: "third party", weight: 3 },
      { re: /\bvendors?\b/i, term: "vendor", weight: 3 },
      { re: /\b(service providers?|outsourc(e|ed|ing))\b/i, term: "service provider", weight: 3 },
      { re: /\bdue diligence\b/i, term: "due diligence", weight: 2 },
      { re: /\b(fintech|bank-fintech|partnership)s?\b/i, term: "fintech partnership", weight: 1 },
      { re: /\b(cloud|concentration)\b/i, term: "cloud/concentration", weight: 1 },
    ],
    references: { sr26_2: ["VII"], fsAiRmf: ["MANAGE"] },
    reviewStep: "Check whether affected vendor AI is in your inventory and whether contracts give you the evidence you need to validate it.",
  },
  {
    key: "DOCUMENTATION_STANDARDS", label: "Documentation and inventory",
    description: "Model and AI inventories, documentation, records and evidence.",
    signals: [
      { re: /\binventor(y|ies)\b/i, term: "inventory", weight: 3 },
      { re: /\bdocumentation\b/i, term: "documentation", weight: 3 },
      { re: /\b(record-?keeping|records?|audit trail)\b/i, term: "records", weight: 2 },
      { re: /\b(report(ing)? requirements?|disclos(e|ure))\b/i, term: "reporting/disclosure", weight: 1 },
    ],
    references: { sr26_2: ["VI"], fsAiRmf: ["GOVERN", "MAP"] },
    reviewStep: "Check that your inventory and documentation would answer the item's questions without rework.",
  },
  {
    key: "GENERATIVE_AI", label: "Generative and agentic AI",
    description: "Generative AI, large language models, foundation models and AI agents, which SR 26-2 places outside its scope.",
    signals: [
      { re: /\bgenerative\b/i, term: "generative", weight: 3 },
      { re: /\blarge language models?\b/i, term: "large language model", weight: 3 },
      { re: /\bLLMs?\b/, term: "LLM", weight: 3 },
      { re: /\bagentic\b|\bAI agents?\b/i, term: "agentic AI", weight: 3 },
      { re: /\bfoundation models?\b/i, term: "foundation model", weight: 3 },
      { re: /\b(chatbots?|deepfakes?|synthetic (media|identit(y|ies)))\b/i, term: "chatbot/deepfake", weight: 2 },
      { re: /\b(frontier (AI|models?)|super ?intelligence)\b/i, term: "frontier AI", weight: 2 },
    ],
    references: { sr26_2: ["II"], fsAiRmf: ["GOVERN", "MAP", "MEASURE", "MANAGE"] },
    reviewStep: "Decide which internal standard governs the affected generative or agentic AI use, since SR 26-2 does not.",
  },
  {
    key: "ENFORCEMENT_SIGNAL", label: "Enforcement and supervisory findings",
    description: "Enforcement actions, consent orders, penalties and supervisory findings.",
    signals: [
      { re: /\benforcement actions?\b/i, term: "enforcement action", weight: 3 },
      { re: /\b(consent order|cease[- ]and[- ]desist|civil money penalt(y|ies)|written agreement|prohibition order)\b/i, term: "formal action", weight: 3 },
      { re: /\b(matters requiring (immediate )?attention|MRAs?)\b/, term: "MRA", weight: 3 },
      { re: /\b(supervisory highlights|examination findings)\b/i, term: "supervisory findings", weight: 3 },
      { re: /\b(penalt(y|ies)|fine[sd]?|settle(ment|s|d))\b/i, term: "penalty/settlement", weight: 2 },
      { re: /\bterminat(es|ion of) enforcement\b/i, term: "termination of action", weight: 2 },
    ],
    references: { sr26_2: ["VI"], fsAiRmf: ["GOVERN", "MANAGE"] },
    reviewStep: "Read the underlying order for the control failure cited and test whether the same gap exists in your program.",
  },
  {
    key: "INTERNATIONAL_ALIGNMENT", label: "International standards",
    description: "FSB, Basel Committee, EU AI Act and other non-US standard setters.",
    signals: [
      { re: /\bEU AI Act\b|\bEuropean Union\b|\bEuropean Commission\b/i, term: "EU", weight: 3 },
      { re: /\b(Financial Stability Board|FSB)\b/, term: "FSB", weight: 2 },
      { re: /\b(Basel|BCBS|IOSCO|OECD|G20|IMF)\b/, term: "international standard setter", weight: 2 },
      { re: /\b(international|cross-border|global)\b/i, term: "international", weight: 1 },
    ],
    references: { sr26_2: [], fsAiRmf: ["GOVERN"] },
    reviewStep: "Note whether the item could become a supervisory expectation for your US operations or non-US affiliates.",
  },
  {
    key: "OPERATIONAL_RISK", label: "Operational and systemic risk",
    description: "Operational resilience, cyber and fraud risk, incidents and financial stability.",
    signals: [
      { re: /\boperational (risk|resilience)\b/i, term: "operational resilience", weight: 3 },
      { re: /\b(cyber(security)?|incidents?|outages?)\b/i, term: "cyber/incident", weight: 2 },
      { re: /\b(fraud|scams?|impersonation)\b/i, term: "fraud", weight: 2 },
      { re: /\b(financial stability|systemic)\b/i, term: "financial stability", weight: 2 },
      { re: /\bconcentration risk\b/i, term: "concentration risk", weight: 2 },
    ],
    references: { sr26_2: ["III"], fsAiRmf: ["MANAGE"] },
    reviewStep: "Check whether incident, fraud and resilience plans cover failures of the affected AI systems.",
  },
  {
    key: "CONSUMER_PROTECTION", label: "Consumer protection and fairness",
    description: "Fair lending, adverse action, explainability, UDAAP and consumer harm.",
    signals: [
      { re: /\b(fair lending|ECOA|Equal Credit Opportunity|Regulation B)\b/i, term: "fair lending", weight: 3 },
      { re: /\badverse action\b/i, term: "adverse action", weight: 3 },
      { re: /\b(disparate impact|discriminat(ion|ory)|bias)\b/i, term: "discrimination/bias", weight: 3 },
      { re: /\b(explainab(le|ility)|transparen(t|cy)|interpretab(le|ility))\b/i, term: "explainability", weight: 2 },
      { re: /\b(UDAAP|unfair|deceptive|abusive)\b/i, term: "UDAAP", weight: 2 },
      { re: /\b(consumers?|borrowers?|FCRA|credit report(ing)?)\b/i, term: "consumers", weight: 1 },
    ],
    references: { sr26_2: ["IV"], fsAiRmf: ["MEASURE", "MANAGE"] },
    reviewStep: "Check that AI-assisted consumer decisions can produce specific, accurate reasons and are tested for disparate impact.",
  },
];

const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);

function category(key) { return CATEGORIES.find((c) => c.key === key) || null; }

// Expands a category's reference keys into citable objects.
function referencesFor(key) {
  const c = category(key);
  if (!c) return { sr26_2: [], fsAiRmf: [] };
  return {
    sr26_2: c.references.sr26_2.map((s) => ({ section: s, name: SR26_2.sections[s].name, pages: SR26_2.sections[s].pages })),
    fsAiRmf: c.references.fsAiRmf.map((f) => ({ function: FS_AI_RMF.functions[f].name })),
  };
}

module.exports = { SR26_2, FS_AI_RMF, AI_SIGNALS, MODEL_RISK_SIGNALS, CATEGORIES, CATEGORY_KEYS, category, referencesFor };
