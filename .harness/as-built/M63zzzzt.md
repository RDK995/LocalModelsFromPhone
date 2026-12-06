# As Built — M63zzzzt

Baseline: cf0a94c247a80a653031744369eeed13f83da205
Change source: git diff cf0a94c2 HEAD -- ':!.harness' (16 tracked files, committed on the milestone branch) plus `git status --porcelain --untracked-files=all -- ':!.harness'` (43 untracked files, uncommitted). No tracked file is modified outside the commit range.

Claimed Components (from the milestone's Architecture field): C16

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C4["C4 — Server HTTP layer"]
  C7["C7 — Ollama client (context)"]
  C9["C9 — Mac ops tooling"]
  C16["C16 — Jobs and projects"]
  NEWSHARED["NEW-shared-wire-types (unplanned)"]
  C1 -->|"type import APIClient (featurePlan.ts line 7)"| C2
  C1 -->|"type imports FeatureView, JobView (featureCards.ts line 8, featurePlan.ts line 6)"| NEWSHARED
  C4 -->|"imports featureJobs and jobs; registers already-done handlers (featureRoutes.ts lines 13, 143)"| C16
  C16 -->|"calls back handlers.evidence and handlers.ended (jobs.ts endIfAlreadyDone)"| C4
  C4 -->|"type imports wire shapes (featureRoutes.ts line 22)"| NEWSHARED
  C16 -->|"type imports FeatureCheckRun, FeatureState (featureStore.ts line 8, featureJobs.ts line 7)"| NEWSHARED
  C4 -->|"test-only: OllamaClient import (featureJobAlreadyDone.test.ts line 11)"| C7
```

C9 appears as a node with no edge: its one changed file runs only against a stub server it starts itself.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (location per D-M36-1: `server/src/jobs/`; no `### C16` entry exists in the Components section) | `server/src/jobs/featureCommentary.ts` (M), `server/src/jobs/featureCommentary.test.ts` (M), `server/src/jobs/featureHandoff.ts` (M), `server/src/jobs/featureHandoff.test.ts` (M), `server/src/jobs/featureJobs.ts` (M), `server/src/jobs/featurePlan.ts` (M), `server/src/jobs/featurePlanTestsOnly.test.ts` (A), `server/src/jobs/featureStore.ts` (M), `server/src/jobs/jobs.ts` (M), `server/fixtures/feature-plans/2026-11-12T12-36-19-678Z-572c8x__9b33a055__job-list.json` (A, read by featurePlanTestsOnly.test.ts line 10) | Yes |
| C4 | Server HTTP layer | `server/src/http/featureRoutes.ts` (M), `server/src/http/featureAlreadyDoneTryAgain.test.ts` (A), `server/src/http/featureJobAlreadyDone.test.ts` (A) | No |
| C1 | Phone screens | `mobile/src/ui/featureCards.ts` (M), `mobile/src/ui/featurePlan.ts` (M) | No |
| C9 | Mac ops tooling (server/scripts test tooling placed under C9 by D-M63zi-1 and D-M63zs-1; Components entry location is `ops/`) | `server/scripts/e2e-runner-package.test.ts` (untracked, new) | No |
| NEW-shared-wire-types | Shared API wire types consumed by phone and server (no agreed component id; Repo layout row names `shared/` without a C-id) | `shared/api.ts` (M) | No |

Context only (not in the milestone's files as changed, but crossed into by its code):
- C2 App server client: `mobile/src/api/client` (`APIClient` type import from `featurePlan.ts`; the import line itself is pre-existing).
- C7 Ollama client: `server/src/ollama/client` (`OllamaClient` import in a C4 test; the import line is pre-existing).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Feature routes import feature job, store and JobService code; route registers the already-done evidence reader and ended listener on JobService | `server/src/http/featureRoutes.ts` line 13 (`from "../jobs/featureJobs"`), line 143 `jobService.onFeatureJobAlreadyDone({`, line 146 `alreadyDoneEvidence(...)`, line 148 `onFeatureJobAlreadyDone(approvalDeps, job)` |
| C16 | C4 | JobService calls back the handlers C4 supplied when an already-done feature job ends | `server/src/jobs/jobs.ts` `endIfAlreadyDone`: `handlers.evidence(job)` and `await handlers.ended(job)`; interface `FeatureAlreadyDoneHandlers` in the same file |
| C1 | C2 (context) | Type-only import of the API client | `mobile/src/ui/featurePlan.ts` line 7 `import type { APIClient } from "@/api/client"` |
| C1 | NEW-shared-wire-types | Type imports of wire shapes | `mobile/src/ui/featureCards.ts` line 8, `mobile/src/ui/featurePlan.ts` line 6 (`from "@shared/api"`) |
| C4 | NEW-shared-wire-types | Type imports of wire shapes | `server/src/http/featureRoutes.ts` line 22 (`from "@shared/api"`) |
| C16 | NEW-shared-wire-types | Type imports of wire shapes | `server/src/jobs/featureStore.ts` line 8, `server/src/jobs/featureJobs.ts` line 7 (`from "@shared/api"`) |
| C4 (tests) | C7 (context) | Test-only import of the Ollama client | `server/src/http/featureJobAlreadyDone.test.ts` line 11 `import { OllamaClient } from "../ollama/client"`; the same import is in `featureAlreadyDoneTryAgain.test.ts` line 11 |

Edge count: 7 rows (5 between components in the change set plus 2 context crossings from tests and mobile type imports). Not drawn: C9 test file to its own stub server (HTTP to `127.0.0.1` on a port it starts); the stub is not C4 code.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Empty file (0 bytes). Its name does not match any agreed responsibility and it has no content to attribute. |
| `server/fixtures/plan-replies/replies/*.json` (16 untracked files) | Recorded model replies. No changed file in this milestone references them by name (grep over `server/src` and `server/scripts` found no match). Directory alone was not treated as attribution. |
| `server/fixtures/red-tests/tests/*.json` (11 untracked files) | Recorded red-test outputs. Same reason as above: no changed file references them by name. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/*` (4 files), `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (3 files) | Report and marketing assets outside the system's component locations. Not system code. |
| `research_notes/Model roles and upgrade options/*.md` (4 files) | Research notes. Not system code. |

Unmapped total: 1 + 16 + 11 + 10 + 4 = 42 files (27 fixtures, 1 empty file, 14 reports and research notes).

Attributed: 17 of 59 files (16 tracked + `e2e-runner-package.test.ts`).

## Claim vs Observation

- Claimed C16: present in the diff (10 files). Matched.
- Observed, not claimed: C4 (`featureRoutes.ts` and two new HTTP tests). The Architecture field lists only C16.
- Observed, not claimed: C1 (two phone screen files under `mobile/src/ui/`).
- Observed, not claimed: C9 (`server/scripts/e2e-runner-package.test.ts`, untracked). Attributed to C9 through D-M63zi-1 and D-M63zs-1, whose Components location is `ops/`.
- Observed, not claimed: NEW-shared-wire-types (`shared/api.ts`).
- Note on the claim side: the Components section of `.harness/architecture.md` has entries C1 through C15 only. C16's location and responsibility appear in D-M36-1 and later deviation records, not as a `### C16` entry.
