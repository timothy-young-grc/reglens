# Taxonomy

Ten categories, each mapped to the parts of SR 26-2 and the FS AI RMF it is relevant to. Generated from [`src/taxonomy.js`](../src/taxonomy.js) by `npm run build`; edit the code, not this page.

## Frameworks

- **SR 26-2**, Revised Guidance on Model Risk Management (2026-04-17). [Letter](https://www.federalreserve.gov/supervisionreg/srletters/SR2602.htm), [attachment](https://www.federalreserve.gov/supervisionreg/srletters/SR2602a1.pdf). Supersedes SR 11-7 and SR 21-8. Section names and pages were checked against the attachment on 2026-12-28.
- **FS AI RMF**, Financial Services AI Risk Management Framework v1.0. Cyber Risk Institute with the FSSCC AI Executive Oversight Group; released with Treasury on 2026-02-19. [Source](https://cyberriskinstitute.org/artificial-intelligence-risk-management/). 230 control objectives aligned to the NIST AI RMF functions. Per-function counts are from a secondary summary and should be checked against the Risk and Control Matrix before being quoted. RegLens maps to functions, not yet to individual control objectives.

| SR 26-2 section | Name | Pages |
| --- | --- | --- |
| I | Introduction | 1 |
| II | Purpose and Scope | 2-3 |
| III | Overview of Model Risk and Model Risk Management | 3-5 |
| IV | Model Development and Model Use | 5-7 |
| V | Model Validation and Monitoring | 7-10 |
| VI | Governance and Controls | 10-11 |
| VII | Vendor and Other Third-Party Products | 11-12 |

| FS AI RMF function | Control objectives (secondary source) |
| --- | --- |
| Govern | 81 |
| Map | 47 |
| Measure | 59 |
| Manage | 43 |

**Scope note.** SR 26-2 footnote 3 (p. 3) places generative AI and agentic AI models outside its scope. Items about them are relevant to model risk practice but are not covered by SR 26-2 itself.

## Relevance

An item is `ai` if its title or summary uses an AI term: AI, artificial intelligence, machine learning, generative, large language model, LLM, agentic, AI agent, foundation model, deepfake, chatbot, automated decision, algorithm, neural network, superintelligence. It is `model-risk` if it has no AI term but uses a model risk term: model risk, model governance, SR 26-2, SR 11-7, OCC 2011-12, quantitative model. It is `adjacent` if neither applies but one category scores 6 or more. Everything else is `out-of-scope`.

## Categories

### Model classification and scope (`MODEL_CLASSIFICATION`)

How AI and models are defined, scoped, tiered or classified by guidance.

- **Relevant to:** SR 26-2 II Purpose and Scope; SR 26-2 III Overview of Model Risk and Model Risk Management; FS AI RMF Map
- **Signals (weight):** definition of model/AI (3), tiering (3), scope (1), classification (1), lexicon (2), model risk management (2)
- **Suggested review step:** Check whether the item changes what your inventory treats as a model or AI use case, or how it is tiered.

### Validation and monitoring (`VALIDATION_REQUIREMENTS`)

Independent validation, testing, effective challenge, outcomes analysis and ongoing monitoring.

- **Relevant to:** SR 26-2 V Model Validation and Monitoring; FS AI RMF Measure
- **Signals (weight):** validation (3), effective challenge (3), outcomes testing (3), ongoing monitoring (3), testing/evaluation (1), performance (1)
- **Suggested review step:** Compare the item's expectations with your validation and monitoring standards for affected models.

### Accountability and oversight (`ACCOUNTABILITY_STRUCTURE`)

Board and senior management oversight, roles, human review and escalation.

- **Relevant to:** SR 26-2 VI Governance and Controls; FS AI RMF Govern
- **Signals (weight):** human oversight (3), board/senior management (3), roles and responsibilities (3), accountability (2), governance (1), approval/escalation (1)
- **Suggested review step:** Confirm who owns the affected decisions and that review and escalation are documented, not assumed.

### Third-party and vendor risk (`THIRD_PARTY_RISK`)

Vendor and third-party models, service providers, outsourcing and bank-fintech arrangements.

- **Relevant to:** SR 26-2 VII Vendor and Other Third-Party Products; FS AI RMF Manage
- **Signals (weight):** third party (3), vendor (3), service provider (3), due diligence (2), fintech partnership (1), cloud/concentration (1)
- **Suggested review step:** Check whether affected vendor AI is in your inventory and whether contracts give you the evidence you need to validate it.

### Documentation and inventory (`DOCUMENTATION_STANDARDS`)

Model and AI inventories, documentation, records and evidence.

- **Relevant to:** SR 26-2 VI Governance and Controls; FS AI RMF Govern, Map
- **Signals (weight):** inventory (3), documentation (3), records (2), reporting/disclosure (1)
- **Suggested review step:** Check that your inventory and documentation would answer the item's questions without rework.

### Generative and agentic AI (`GENERATIVE_AI`)

Generative AI, large language models, foundation models and AI agents, which SR 26-2 places outside its scope.

- **Relevant to:** SR 26-2 II Purpose and Scope; FS AI RMF Govern, Map, Measure, Manage
- **Signals (weight):** generative (3), large language model (3), LLM (3), agentic AI (3), foundation model (3), chatbot/deepfake (2), frontier AI (2)
- **Suggested review step:** Decide which internal standard governs the affected generative or agentic AI use, since SR 26-2 does not.

### Enforcement and supervisory findings (`ENFORCEMENT_SIGNAL`)

Enforcement actions, consent orders, penalties and supervisory findings.

- **Relevant to:** SR 26-2 VI Governance and Controls; FS AI RMF Govern, Manage
- **Signals (weight):** enforcement action (3), formal action (3), MRA (3), supervisory findings (3), penalty/settlement (2), termination of action (2)
- **Suggested review step:** Read the underlying order for the control failure cited and test whether the same gap exists in your program.

### International standards (`INTERNATIONAL_ALIGNMENT`)

FSB, Basel Committee, EU AI Act and other non-US standard setters.

- **Relevant to:** no SR 26-2 section; FS AI RMF Govern
- **Signals (weight):** EU (3), FSB (2), international standard setter (2), international (1)
- **Suggested review step:** Note whether the item could become a supervisory expectation for your US operations or non-US affiliates.

### Operational and systemic risk (`OPERATIONAL_RISK`)

Operational resilience, cyber and fraud risk, incidents and financial stability.

- **Relevant to:** SR 26-2 III Overview of Model Risk and Model Risk Management; FS AI RMF Manage
- **Signals (weight):** operational resilience (3), cyber/incident (2), fraud (2), financial stability (2), concentration risk (2)
- **Suggested review step:** Check whether incident, fraud and resilience plans cover failures of the affected AI systems.

### Consumer protection and fairness (`CONSUMER_PROTECTION`)

Fair lending, adverse action, explainability, UDAAP and consumer harm.

- **Relevant to:** SR 26-2 IV Model Development and Model Use; FS AI RMF Measure, Manage
- **Signals (weight):** fair lending (3), adverse action (3), discrimination/bias (3), explainability (2), UDAAP (2), consumers (1)
- **Suggested review step:** Check that AI-assisted consumer decisions can produce specific, accurate reasons and are tested for disparate impact.

## Scoring

Each signal found adds its weight, doubled when it is in the title. The highest score is the primary category; others scoring 3 or more are secondary (at most three). Ties go to the category listed first. Confidence is `strong` at 6 or more, otherwise `weak`.
