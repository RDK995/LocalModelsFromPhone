# As Built — M63zzzzzzq

Baseline: 70c845dfcaff2f2fd5262ff44bf786edc645727d
Change source: git diff 70c845dfcaff2f2fd5262ff44bf786edc645727d HEAD (committed range, `.harness/` excluded), plus uncommitted files from `git status --porcelain` (outside `.harness/`)

Branch at record time: m63zzzzzzq-absent-check-later-job
Commits in range: f73f4614 (T1), 1465b590 (T2), 20b711b1 (T3), d21996c8 (T4), 428e6948 (status), plus 66cb969b (baseline/packets; touches `.harness/` only)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed)"]
  C9["C9 — Mac ops tooling, test-tooling role (changed)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C5["C5 — Model manager (context, not changed)"]
  C6["C6 — Generation manager (context, not changed)"]
  C7["C7 — Ollama client (context, not changed)"]
  C16 -.->|"test only: imports createServer, route tests drive C4"| C4
  C16 -.->|"test only: imports ModelManager"| C5
  C16 -.->|"test only: imports GenerationManager"| C6
  C16 -.->|"test only: imports OllamaClient"| C7
  C16 -.->|"test only: imports fake-ollama.ts"| C9
```

No production (non-test) edge crosses a component boundary in this change set. The solid arrows of the architecture are not present in the diff. Intra-C16 imports are listed below the edge table and are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/featureJobs.ts` (M), `server/src/jobs/featurePlan.ts` (M), `server/src/jobs/featureStore.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/finalScenariosClash.ts` (A), `server/src/jobs/finalScenariosClash.test.ts` (A), `server/src/jobs/featureChecksLaterJobClash.test.ts` (A), `server/src/http/featureFinalScenariosClash.test.ts` (A, lives in C4's folder, tests C16 feature flow), `server/fixtures/feature-checks/p4x11z-checks.json` (A), `shared/api.ts` (M, feature wire fields) | Yes |
| C9 | Mac ops tooling (test-tooling role per D-M63zs-1) | `server/fixtures/red-tests/labels.json` (M), `server/scripts/e2e-runner-package.test.ts` (uncommitted, A-untracked) | No |
| C4 | Server HTTP layer | none changed; context only (imported by a test) | Claimed by architecture, not touched |
| C5 | Model manager | none changed; context only (imported by a test) | Not claimed by this milestone |
| C6 | Generation manager | none changed; context only (imported by a test) | Not claimed by this milestone |
| C7 | Ollama client | none changed; context only (imported by a test) | Not claimed by this milestone |

Attribution notes:
- `shared/api.ts` is attributed to C16 because the change adds `"replan"` to the feature record's `pause_suggested` wire type (D-M53-1 places feature wire shapes there). Its other importers (C1/C2 on the phone) are not changed in this range.
- `featureFinalScenariosClash.test.ts` sits under `server/src/http/` (C4's location) but its subject is C16's feature job checks; it is attributed to C16.
- `e2e-runner-package.test.ts` is uncommitted; its header names milestone M63zx, not this milestone. It is attributed to C9 by its path and role only.

## Edges Observed

All edges below are test-only. No production edge crosses a component boundary in the change set.

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | `createServer` drives the feature routes over HTTP | `server/src/http/featureFinalScenariosClash.test.ts:6` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 (test) | C5 | `ModelManager` constructed for the test server | `server/src/http/featureFinalScenariosClash.test.ts:9` `import { ModelManager } from "../models/manager";` |
| C16 (test) | C6 | `GenerationManager` constructed for the test server | `server/src/http/featureFinalScenariosClash.test.ts:8` `import { GenerationManager } from "../generations/manager";` |
| C16 (test) | C7 | `OllamaClient` used against the fake Ollama | `server/src/http/featureFinalScenariosClash.test.ts:10` `import { OllamaClient } from "../ollama/client";` |
| C16 (test) | C9 | `startFakeOllama` and `FAKE_REVIEW_MODEL` from Mac-side test tooling | `server/src/http/featureFinalScenariosClash.test.ts:11` `import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";` |

Intra-component imports (not boundary crossings, listed for traceability):
- `server/src/jobs/jobs.ts:60` imports `planningClashOf, planningClashReason` from `./finalScenariosClash`.
- `server/src/jobs/featureJobs.ts:11` imports `isPlanningClashReason` from `./finalScenariosClash`.
- `server/src/jobs/featurePlan.ts` adds `laterJobClash` and `buildsOnThrough` in the same file, used by `validateFeatureChecks` and `keepValidChecks`.

Edges Observed count: 5 (all test-only).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty and uncommitted. Its name differs by one letter from the existing `server/src/jobs/workerTurn.ts`; no content to attribute. |
| `server/fixtures/plan-replies/replies/*` (58 untracked files) | Uncommitted recorded planning replies. Path suggests C16 planning fixtures, but the contents were not inspected, so no attribution is made. |
| `server/fixtures/red-tests/tests/*` (37 untracked files) | Uncommitted red-test replay records from earlier e2e runs. Contents not inspected; not attributed. |
| `reports/*` (10 untracked files, including `reports/linkedin-*` media) | Documents, graphics and video. Not system code; no component. |
| `research_notes/*` (4 untracked files) | Research notes. Not system code; no component. |

Totals: 122 files in the change set (11 committed, 111 uncommitted outside `.harness/`). 12 attributed, 110 unmapped.

## Claim vs Observation

- Claimed `C16`: observed. The committed diff contains C16 files (10 files listed above).
- Observed `C9` (`server/fixtures/red-tests/labels.json` committed in range; `server/scripts/e2e-runner-package.test.ts` uncommitted): not in Claimed Components.
- Claimed components with no matching change: none.
- Uncommitted files outside `.harness/` (110 unmapped, listed above) are not claims and are not attributed to any component.
