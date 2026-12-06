# As Built — M63zzzzzd

Baseline: 47ce632c045e511b89c14b7f43e60f619c40d6b3
Change source: git diff 47ce632c HEAD (branch m63zzzzzd-review-model-dispute, HEAD fb1ae519), plus `git status --porcelain -uall` for uncommitted non-`.harness/` files (2 untracked code files, 37 untracked non-code entries, listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  NEWE2E["NEW-e2e-runner (unplanned)"]
  C5["C5 — Model manager (context, pre-existing)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  C4 -->|"JobsOptions.disputeReview flag into JobService"| C16
  C4 -->|"test-only: createProject import"| C16
  C16 -->|"ensureLoaded(review model) through JobModelPort"| C5
  C16 -->|"red_test_dispute_review chat through Ollama client"| C7
  NEWE2E -->|"HTTP GET /v1/jobs, /v1/features, POST /v1/projects, /v1/features"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (M); `server/src/http/jobsRedDispute.test.ts` (M); `server/src/http/jobsRedSendBack.test.ts` (M); `server/src/http/jobsRedDisputeReview.test.ts` (A) | Yes (Architecture field: C4) |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M); `server/src/jobs/jobModel.ts` (M); `server/src/jobs/redRules.ts` (M); `server/src/jobs/redDisputeVerdict.test.ts` (A) | Yes (Architecture field: C16) |
| NEW-e2e-runner | End-to-end run driver and its report (dev-side script, not in the agreed components) | `server/scripts/e2e-runner.ts` (M); `server/scripts/e2e-runner-disputes.test.ts` (A); `server/scripts/e2e-runner-package.test.ts` (untracked, A) | No |
| C9 | Mac ops tooling | none in the change set | Yes (Architecture field: C9), not observed |

Notes on attribution:
- `server/src/http/*.test.ts` files are attributed to C4 by location (`server/src/http/`). They exercise C16's dispute behaviour through `createServer`; that is noted, not re-attributed.
- C16 is defined in `.harness/architecture.md` by decision records (D-M36-1 onward, e.g. line 668, location `server/src/jobs/`). The `## Components` section of that file ends at C15 and has no `### C16` entry.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | The dispute-review switch `disputeReview` is passed from route options into the job service (new in this milestone); the job service is constructed with the Ollama client | `server/src/http/jobRoutes.ts:39` (option field added), `:104` (`disputeReview: options.disputeReview`), `:93` (`new JobService(options.jobsDir, ollama, …)`) |
| C4 | C16 | Test-only import of C16's project creation (new test file) | `server/src/http/jobsRedDisputeReview.test.ts:7` `import { createProject } from "../jobs/createProject";` |
| C4 | C16 | Test-only: stand-in server built with `jobs: { disputeReview: false }` (existing tests changed to switch the new review off) | `server/src/http/jobsRedDispute.test.ts:53`, `server/src/http/jobsRedSendBack.test.ts:55` |
| C16 | C5 (context) | New caller of the review-model load: `judgeDispute` calls `ensureReviewModel`, which calls the injected job-model port; the port is wired by C4 to the model manager's `loadAndWait` | `server/src/jobs/jobs.ts:3267` (`await this.ensureReviewModel(job.id)` in `judgeDispute`), `:5966-5968` (`ensureReviewModel`, `port.ensureLoaded`), `server/src/http/server.ts:756` (`jobModel: { ensureLoaded: … modelManager.loadAndWait(…) }`). The edge itself predates this milestone; the caller is new. |
| C16 | C7 (context) | New judgement call `red_test_dispute_review` sent through the job service's chat path to the review model; the Ollama client is passed to the job service at construction | `server/src/jobs/jobs.ts:3268` (`chatLogged(this.disputeReviewRequest(…), "red_test_dispute_review", …)`), `:6114` (`chatLogged`), `server/src/http/jobRoutes.ts:93`. The final call inside `chatLogged` to the Ollama client was not traced line by line in this record. |
| NEW-e2e-runner | C4 | HTTP requests to the server's routes (pre-existing in the file; this milestone changed only the report code). The run report reads each job's `red_test_dispute_decided` event detail that C16 writes; the text shape is shared by `server/src/jobs/redRules.ts` (`disputeReviewDecidedDetail`, `disputeDecidedDetail`) and the regex in `server/scripts/e2e-runner.ts` | `server/scripts/e2e-runner.ts:221` (`fetch(\`${base}${path}\`)`), `:277-278` (`/v1/jobs`, `/v1/features`), `:342-346` (`/v1/projects`, `/v1/features`); `e2e-runner.ts:169` (`DISPUTE_DETAIL`), `redRules.ts:117-125` (detail strings) |
| NEW-e2e-runner | NEW-e2e-runner (stub) | Stub server on a free loopback port for the package test; it does not contact C4 | `server/scripts/e2e-runner-package.test.ts:73` (`Bun.serve`), `:79-96` (stub routes) |

Not drawn: `server/scripts/e2e-runner.ts` imports `./test-server` (line 30). `server/scripts/test-server.ts` is not in this change set and is not attributed.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Empty file (0 lines). The name suggests a worker-turn module but the file has no content, so no responsibility can be read from it. |
| `server/fixtures/plan-replies/replies/*.json` (17 untracked files: 2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json, 2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json, and 15 more under the 2026-11-11 and 2026-11-12 prefixes) | Untracked recorded model-reply fixtures, not committed, not source. Their names indicate job plan and split replies, but they are captured data, not code of any component. |
| `server/fixtures/red-tests/tests/*.json` (6 untracked files: 2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1/a2/a3.json, 2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json, 2026-11-12T20-02-04-832Z-wjb23c__b0f9f5a3__t0-a1/a4.json) | Untracked recorded red-test fixtures, not committed, not source. Captured data, not code of any component. |
| `reports/M51 series audit.md` (untracked) | Markdown report outside the source tree; no component responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report outside the source tree; no component responsibility. |
| `research_notes/Model roles and upgrade options/` (4 untracked files: claude_tier_routing.md, job_model_candidates.md, review_chat_research_models.md, runtime_reliability_levers.md) | Research notes outside the source tree; no component responsibility. |
| `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` (untracked) | Media assets outside the source tree; no component responsibility. |
| `reports/linkedin-graphic-src/` (untracked directory, 5 files by count subtraction; contents not listed individually) | Graphic source outside the source tree; no component responsibility. |

Count check: 49 changed non-`.harness/` files in total (10 committed, 39 untracked). 11 attributed, 38 unmapped.

## Claim vs Observation

- C9 is claimed in the Architecture field. No file under `ops/` (or any other C9 location) is in the change set.
- C4 is claimed and is in the change set, but the C4 diff adds no route and changes no route: `jobRoutes.ts` adds one option field and one pass-through line; the other C4 files are tests.
- NEW-e2e-runner is observed (dev-side run driver under `server/scripts/`) and is not claimed. No agreed component names this location.
- C16 is claimed and observed. Note: `## Components` in `.harness/architecture.md` has no `### C16` entry; C16 is defined only in decision records (D-M36-1 and later).
- Edges C16 → C5 and C16 → C7 are pre-existing edges; this milestone adds new callers of them, not new edges.
