# As Built — M63zzzzzzd

Baseline: ed7d075178589a49baa61640315288f4b4b9fe65
Change source: git diff ed7d075178589a49baa61640315288f4b4b9fe65 HEAD (HEAD = 6c0f5654, branch m63zzzzzzd-off-limits-review-decision)

Commits in range (9): 4b5f9d04 (T1), a9860328 (T2), f44eed34 (T3), 96d30533 (T5), 418683a4, 27ba182f, 355c0b84 (C1), 1318b41e, e7861601 (C2a), a828b15d (C2b), 6c0f5654.

Committed change set: 14 files, +2093 / -54, all under `server/`. Nothing under `mobile/`, `ops/`, `search/` or `shared/` changed.

Uncommitted state: `git status --porcelain` (excluding `.harness/`) shows no modified tracked files and 88 untracked paths. None of them is in the committed change set. They are listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (test files only in this milestone)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  C9["C9 — Mac ops tooling (test driver in server/scripts)"]
  C16["C16 — Jobs and projects"]
  C4 -->|"test imports createServer and createProject, drives /v1/jobs routes"| C16
  C16 -->|"off-limits decision request (OllamaChatRequest, reviewModelName) on the job model's chat path"| C7
  C9 -->|"runner calls /v1/projects, /v1/features, /v1/jobs/{id} (stubbed in test)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/jobModel.ts` (M), `server/src/jobs/offLimitsDecision.ts` (A, new helpers), `server/src/jobs/offLimitsDecision.test.ts` (A) | Yes (listed in Claimed Components) |
| C4 | Server HTTP layer (test files only) | `server/src/http/jobsOffLimitsAllow.test.ts` (A), `jobsOffLimitsAttemptEnd.test.ts` (A), `jobsOffLimitsDecision.test.ts` (A), `jobsOffLimitsDecisionOnce.test.ts` (A), `jobsOffLimitsDecisionRed.test.ts` (A), `jobsOffLimitsStale.test.ts` (A), `jobsRedDispute.test.ts` (M), `jobsRedDisputeReview.test.ts` (M) | Yes |
| C9 | Mac ops tooling (test driver in `server/scripts/`) | `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-runner-offlimits.test.ts` (A) | Yes |
| C7 | Ollama client | none changed; appears only as the far end of the C16 edge | No (context only) |

No `NEW-<name>` component was observed. Every changed file fits an agreed component.

Notes on attribution:
- C16 is not a `### C16` heading in `## Components` of `architecture.md`. It is defined in the decision record `D-M36-1` (the "New server component C16 (jobs and projects)" entry). It is attributed to C16 on that basis.
- The C4 files are tests. They call `createServer` and send requests to C4's routes. No production file under `server/src/http/` changed in this range.
- The C9 files live under `server/scripts/`. Decision records `D-M63zi-1` and `D-M63zs-1` place that folder in the C9 role.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test code builds the server and a project in-process, then drives job routes | `server/src/http/jobsOffLimitsAllow.test.ts:6-7` (`import { createServer, ... } from "./server"`, `import { createProject } from "../jobs/createProject"`); same import pair in the other five new `jobsOffLimits*.test.ts` files and in `jobsRedDispute*.test.ts`; `server/src/http/jobsOffLimitsAttemptEnd.test.ts:52` passes `jobs: {...}` options to `createServer` |
| C16 | C7 | Off-limits review-model request, typed as the Ollama chat request, goes out on the job model's chat path | `server/src/jobs/jobs.ts:11` (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`, unchanged by this milestone); diff hunk at `jobs.ts` line 196 calls `this.offLimitsDecisionRequest(job, task, worktree, file, block.output)`; the request is built with `model: this.reviewModelName` (diff lines 212, 251); the existing chat path it uses is HEAD `jobs.ts:6972` (`this.ollama.chat(request, signal)`). Caveat: the send call for the decision request itself was not separately located; the edge is drawn from the shared request type and the shared chat path |
| C9 (test driver) | C4 | The runner issues requests to server route strings; the test stubs them | `server/scripts/e2e-runner-offlimits.test.ts:33` (`/v1/projects`), `:34` (`/v1/features`), `:35` (`/v1/features/stand-in`), `:45` (`/v1/jobs/${j.id}`); `server/scripts/e2e-runner.ts` added `offLimitsLines` (17 added lines), which reads each job record's `events` returned by the server |

No edge was drawn for the `mobile/`, `ops/` or `search/` components, since nothing in the change set touches them.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, dated Nov 10. Not in the committed range. Name does not match any agreed component. Not attributed to this milestone |
| `server/src/jobs/workerActions.ts`, `workerActions.test.ts`, `workerTurn.ts`, `workerTurnPathTidy.test.ts` | Untracked, dated Nov 9 to Nov 12, inside `server/src/jobs/` (C16's folder). Not in the committed range, and no committed change in this milestone refers to them. Not attributed to this milestone |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. Its header cites M63zx / FR144, an earlier milestone. Not in the committed range. Not attributed to this milestone |
| `server/fixtures/plan-replies/replies/*.json` (about 40 files) | Untracked fixture recordings dated Nov 11 to Nov 15. Not in the committed range. Not attributed to this milestone |
| `server/fixtures/red-tests/tests/*.json` (about 20 files) | Untracked fixture recordings dated Nov 11 to Nov 15. Not in the committed range. Not attributed to this milestone |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/` | Untracked documents and media outside the server and the agreed components. Not in the committed range. Not attributed to this milestone |

Total: 88 untracked paths outside `.harness/`. The list above is grouped and not exhaustive for the fixture and report folders. The full list is `git status --porcelain --untracked-files=all -- . ':(exclude).harness'`.

## Claim vs Observation

- Claimed `C16`, `C4`, `C9`. Observed `C16`, `C4` (test files only, no production file changed), `C9` (`server/scripts/` test driver and runner). All three claimed components have files in the committed change set.
- Observed but not claimed: `C7` appears only as the far end of the C16 edge. No file in the change set is attributed to C7.
- Observed but not claimed, as a component: none.
- Untracked non-`.harness` files (88 paths) are not in the committed change set. They are recorded under Unmapped Files, not counted as milestone output.
