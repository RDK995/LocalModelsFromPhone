# As Built — M63zzze

Baseline: 3c0079d66c895d037e205a1c710176bdafc049ec
Change source: git diff 3c0079d66c895d037e205a1c710176bdafc049ec HEAD (branch m63zzze-read-default-fresh-subtask-ladder; `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (job engine)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test-only: createServer import and HTTP requests to /v1/jobs routes"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (job engine, `server/src/jobs/`) | `server/src/jobs/workerTurn.ts` (M), `server/src/jobs/workerActions.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/workerActions.test.ts` (M), `server/src/http/jobsWorkerActions.test.ts` (M), `server/src/http/jobsSplitReset.test.ts` (M), `server/src/http/jobsSplitFreshLadder.test.ts` (A; test of job behaviour, located under C4's directory) | Yes — milestone's Architecture field names C16 |

Note on C16: the `## Components` section of `.harness/architecture.md` defines C1–C15 only. C16 is defined by D-M36-1 (`.harness/architecture.md` line 668, under `## Deviations`) as "Jobs and projects", location `server/src/jobs/`.

No `NEW-*` component was observed. The read-action parsing, the read-range reply, and the split ladder are all in files that D-M36-1 places in C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files: `server/src/http/jobsSplitFreshLadder.test.ts`, `server/src/http/jobsSplitReset.test.ts`, `server/src/http/jobsWorkerActions.test.ts`) | C4 (`server/src/http/server.ts`) | Test code imports `createServer`, `setValidToken` and `OllamaStateClient` and issues HTTP requests to job routes (`/v1/jobs`, `/v1/jobs/{id}`, `/v1/jobs/{id}/approve`, `/v1/jobs/{id}/stop`) on 127.0.0.1 | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` (line 5 of each file); request helpers `post`/`get` at line 50–51 of `jobsSplitFreshLadder.test.ts` |

Not drawn as edges:
- `server/src/jobs/workerTurn.ts` imports `MAX_READ_LINES` and `resolveInside` from `./workerActions.ts` (line 12). Both files are C16, so this is internal to the component.
- The milestone's changed production lines in `server/src/jobs/jobs.ts` (the split branch near line 2897 and the Ladder comment near line 450) add no import, call or request to another component. The existing imports of C6 and C7 types at lines 9–10 of `jobs.ts` predate this milestone and are unchanged by it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Not in the commit range and not committed. Its header cites M63zx / FR144 / AC142 (an earlier milestone's e2e-runner package answers). No agreed component covers the e2e runner tooling, and nothing in the file shows it belongs to M63zzze. |
| `reports/M51 series audit.md` (untracked) | Not in the commit range and not committed. A read-only audit report of the M51 series. It is not job-engine code and does not belong to M63zzze's responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | Not in the commit range and not committed. A model-roles report; no agreed component holds that responsibility. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md` (4 untracked files, one directory) | Not in the commit range and not committed. Research notes on model routing; no agreed component holds that responsibility. |

`git status --porcelain` (non-harness) shows exactly these 7 untracked files and no modified tracked files outside `.harness/`. The count of changed files is 14 (7 committed and attributed, 7 untracked and unmapped).

## Claim vs Observation

No mismatch.

The milestone's Architecture field claims C16. The diff contains C16 (all 7 committed files). No component was observed that the milestone did not claim.
