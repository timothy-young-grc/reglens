# Classifier evaluation: rules

Labelled items: 40 (see eval/labelled.json for provenance and caveats).

| Measure | Result |
| --- | --- |
| Relevance, four classes | 100.0% |
| In scope vs out of scope | 100.0% |
| Primary category, in-scope items | 92.6% |

| Category | Support | Precision | Recall |
| --- | --- | --- | --- |
| MODEL_CLASSIFICATION | 3 | 75.0% | 100.0% |
| VALIDATION_REQUIREMENTS | 3 | 100.0% | 100.0% |
| ACCOUNTABILITY_STRUCTURE | 2 | 100.0% | 50.0% |
| THIRD_PARTY_RISK | 2 | 100.0% | 100.0% |
| DOCUMENTATION_STANDARDS | 1 | 100.0% | 100.0% |
| GENERATIVE_AI | 4 | 100.0% | 100.0% |
| ENFORCEMENT_SIGNAL | 3 | 100.0% | 66.7% |
| INTERNATIONAL_ALIGNMENT | 4 | 100.0% | 100.0% |
| OPERATIONAL_RISK | 3 | 100.0% | 100.0% |
| CONSUMER_PROTECTION | 2 | 66.7% | 100.0% |

## Misses

- p16 (public): expected ai/ACCOUNTABILITY_STRUCTURE, got ai/MODEL_CLASSIFICATION
- s35 (synthetic): expected ai/ENFORCEMENT_SIGNAL, got ai/CONSUMER_PROTECTION
