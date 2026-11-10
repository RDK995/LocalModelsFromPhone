# As Built — M63zzzs

Baseline: 98c058daba49b0dc566175ae25d1bec7fb0a7daf
Change source: git diff 98c058daba49b0dc566175ae25d1bec7fb0a7daf HEAD (branch m63zzzs-red-climbing-paths, HEAD 40e1d7e9), plus git status --porcelain for uncommitted entries outside .harness/

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  NEWE2E["NEW-e2e-runner-tests (unplanned, uncommitted)"]
  C16 -->|"test imports createServer, setValidToken from ./server"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 10 committed: `server/src/http/jobsRedClimbingPaths.test.ts` (A), `server/src/jobs/jobs.ts` (M), `server/src/jobs/redClimbingPaths.test.ts` (A), `server/src/jobs/redContent.ts` (M), `server/src/jobs/redCrash.ts` (M), `server/src/jobs/redPaths.ts` (A), `server/src/jobs/redPathsDetail.test.ts` (A), `server/src/jobs/redTestShape.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/taskRedGreenClimbing.test.ts` (A) | Yes (Architecture field of M63zzzs names C16). Not listed under `## Components` in architecture.md; defined in decision D-M36-1 (architecture.md:668-672) with Location `server/src/jobs/`. |
| NEW-e2e-runner-tests | E2E runner package-request test (unplanned) | 1 uncommitted: `server/scripts/e2e-runner-package.test.ts` (`??`) | No. Its header names M63zx (FR144 / AC142), not M63zzzs. |
| C4 | Server HTTP layer | Not changed in this milestone (context only) | Claimed by no M63zzzs field; present in architecture as C4 |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedClimbingPaths.test.ts`) | C4 (`server/src/http/server.ts`) | Test-time import of `createServer` and `setValidToken` to build the HTTP server for the job API test | `server/src/http/jobsRedClimbingPaths.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Internal to C16 (not boundary crossings, listed for reference): `server/src/jobs/redContent.ts` imports `correctClimbingPaths` from `./redPaths` (line 8); `server/src/jobs/redPaths.ts` imports `codeOnly` from `./redTestShape` (line 8); `server/src/jobs/taskRedGreen.ts` imports `outsideEnoentOnly`, `outsideEnoentReason` from `./redCrash` (line 13) and `redContentCheck` from `./redContent` (line 14); `server/src/jobs/jobs.ts` imports `pathsCorrectedDetail`, `pathsCorrectedFeedback` from `./redCrash` (line 7 of the diff, and the new `red_test_paths_corrected` event push).

Not drawn: no edge from the changed files to C1, C2, C3, C5, C6, C7 or C13 in this milestone's diff. `server/src/jobs/jobs.ts` and other pre-existing imports to `../ollama/client` and `../generations/manager` are unchanged by this milestone and are not counted.

Edge count: 1 (boundary crossing).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | A written audit report, not system code. No agreed component or new responsibility applies. Uncommitted; mtime Oct 24 2026. Not part of M63zzzs's committed range. |
| `reports/Model roles and upgrade options.md` (untracked) | A written research report on model roles, not system code. Uncommitted; mtime Oct 24 2026. Not part of M63zzzs's committed range. |
| `research_notes/Model roles and upgrade options/` (untracked directory: `claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md`) | Research notes, not system code. Uncommitted; mtime Oct 24 2026. Not part of M63zzzs's committed range. |

Attributed: 11 of 14 change-set entries (10 committed, 1 uncommitted). Unmapped: 3 entries.

## Claim vs Observation

- Claimed C16: observed. The committed diff contains the C16 files listed above (`server/src/jobs/`, plus the job API test under `server/src/http/`).
- `## Components` in `.harness/architecture.md` lists C1 to C15 only. C16 is defined only in decision D-M36-1 (architecture.md:668-672, location `server/src/jobs/`). This record uses that decision text as the source of the C16 location.
- Observed but not claimed: NEW-e2e-runner-tests (`server/scripts/e2e-runner-package.test.ts`). It is uncommitted, and its header names M63zx, not M63zzzs.
- Claimed components absent from the diff: none.
