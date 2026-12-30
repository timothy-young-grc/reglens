# Design notes

## Principles

1. **Read the source, cite the source.** Only official feeds; references only from a checked table.
2. **Show the words.** Every conclusion carries the text that produced it.
3. **Say what is missing.** Failed sources and undated items are counted, not hidden.
4. **Same input, same bytes.** Snapshots, classifications and digests are deterministic and carry the hash of their input.
5. **The model is optional and checked.** The rules classifier is the baseline; a model can improve on it but cannot bypass the evidence check.

## Data files

| File | Schema | Produced by |
| --- | --- | --- |
| `snapshot.json` | `reglens.snapshot/1`: fetch time, per-source status, normalized items sorted by id | `reglens fetch` |
| `classified.json` | `reglens.classified/1`: the snapshot's items, each with a `classification` | `reglens classify` |
| `digest.json` | `reglens.digest/1`: window, counts, brief, top items, review steps, watch list, coverage, input hash | `reglens digest --format json` |

Item ids are the first 16 hex characters of the SHA-256 of the canonical URL (tracking parameters and fragments removed), so the same document gets the same id across runs and sources.

## What a classification establishes, and what it does not

| It establishes | It does not establish |
| --- | --- |
| The item's title or summary contains the quoted words | That the full document says anything more |
| Those words are associated with the category in the taxonomy | That the item creates an obligation for any particular bank |
| The category is relevant to the listed SR 26-2 sections and FS AI RMF functions | That any program complies, or fails to comply, with either |
| The urgency follows the document type and stated deadlines | That a given bank must act by that date |

## Decision Authority Assurance: module or separate repository?

Decision Authority Assurance (DAA) audits whether an automated or AI-initiated action was actually authorized. RegLens tells a bank what changed in the guidance. They meet at one point: DAA's control mapping cites SR 26-2 and the NIST AI RMF, and RegLens tracks changes to exactly those sources.

**Keep them separate for now.** They have different users (a model risk or compliance analyst reading a digest; an engineer or auditor testing an approval trail), different inputs and different release cadences. Each is easier to understand, review and cite on its own.

**What a link between them could look like later:** RegLens could flag new publications that touch the controls DAA maps (for example, a new statement on human oversight of automated decisions) and open an issue suggesting DAA's control mapping be reviewed. That needs no shared code, only a shared list of references.
