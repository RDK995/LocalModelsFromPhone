# As Built — M63zzn

Baseline: 5f1d31202ac9637423de53f694de60a7c65b1bf2
Change source: git diff 5f1d31202ac9637423de53f694de60a7c65b1bf2 HEAD (plus git status --porcelain for uncommitted work outside .harness/)

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-e2e-tooling (unplanned)"]
  CTX1["E2E runner server/scripts/e2e-runner.ts (context, pre-existing, not in this change set)"]
  CTX2["E2E evidence run folders .harness/evidence/e2e/<run-id>/ (context, data written by the runner)"]
  NEW1 -->|"imports packageAnswerFor, runFeature"| CTX1
  NEW1 -->|"reads report.md, feature.json, jobs/*.json"| CTX2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-tooling | E2E run table and runner tests: builds the run table from evidence run folders (stage reached read from the report's "Where it stopped" line) and tests the runner's package-request answers | server/scripts/e2e-run-table.ts (M), server/scripts/e2e-run-table.test.ts (M), server/scripts/e2e-runner-package.test.ts (untracked) | No. Not named in architecture.md `## Components`; no agreed component's Location covers `server/scripts/`. |
| C16 (not observed) | Jobs and projects, Location `server/src/jobs/` per D-M36-1 | none | Claimed in the `Claimed Components` field. No file under `server/src/jobs/` is in the change set. |

Note on the claim: `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in the decision record `D-M36-1` (and extended by D-M53-1, D-M54-1) and is not a `### C16` entry in `## Components`. The claim is recorded here as made; it was not derived from the diff.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-tooling (`server/scripts/e2e-run-table.test.ts`, `server/scripts/e2e-runner-package.test.ts`) | E2E runner (`server/scripts/e2e-runner.ts`, context) | Imports of `packageAnswerFor`, `runFeature`, `FeatureDefinition`, `RunResult` (test side). The run-table test imports only `./e2e-run-table`. | `server/scripts/e2e-runner-package.test.ts` line 6: `import { packageAnswerFor, runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";` |
| NEW-e2e-tooling (`server/scripts/e2e-run-table.ts`) | E2E evidence run folders (context, data) | Reads `report.md`, `feature.json`, and `jobs/*.json` from each run folder; reads the report's `Where it stopped` line. | `server/scripts/e2e-run-table.ts` lines 116 to 117 (`join(dir, "report.md")`, `join(dir, "feature.json")`), line 131 (`readdirSync(join(dir, "jobs"))`), line 85 (`reportField(report, "Where it stopped")`). The line is written by `server/scripts/e2e-runner.ts` line 474 (not in this change set). |

No edge to any agreed component (C1 to C15, C16) was found in the change set. The `server/scripts/` files import no module under `server/src/` or `mobile/`, and nothing in the change set issues an HTTP request to a running server. The package-request test runs a stub server inside the test; it does not contact C4 or C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md (untracked) | Markdown report at repository root. Not code of the system and not a responsibility of any agreed component. Uncommitted; in `git status` but not in the commit range. |
| reports/Model roles and upgrade options.md (untracked) | Markdown report at repository root. Same reason as above. Uncommitted. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md (untracked) | Research note; not system code. Uncommitted. |
| research_notes/Model roles and upgrade options/job_model_candidates.md (untracked) | Research note; not system code. Uncommitted. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md (untracked) | Research note; not system code. Uncommitted. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md (untracked) | Research note; not system code. Uncommitted. |

Counted: 9 files in the change set (2 committed, 1 untracked test, 2 untracked reports, 4 untracked research notes). Attributed: 3. Unmapped: 6.

Uncommitted-work note: `server/scripts/e2e-runner-package.test.ts` is untracked. Its header cites M63zx / FR144 / AC142, not M63zzn. It is attributed to NEW-e2e-tooling by path and content, and is included in the change set because it is present in the working tree.

## Claim vs Observation

- C16 (Jobs and projects, `server/src/jobs/`) is in `Claimed Components`; the change set contains no file under `server/src/jobs/` and no file that constitutes C16's responsibilities. C16 not observed.
- NEW-e2e-tooling was observed (3 files) and is not claimed by the architecture for M63zzn.
- Architecture `## Components` has no C16 entry (C16 exists only as decision D-M36-1 and its extensions).
