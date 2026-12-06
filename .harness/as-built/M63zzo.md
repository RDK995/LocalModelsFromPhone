# As Built — M63zzo

Baseline: 6a057a03f8df292fec0271d32e869ba5472d641d
Change source: git diff 6a057a03f8df292fec0271d32e869ba5472d641d HEAD (committed) plus git status --porcelain (uncommitted, outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-e2e-runner (unplanned; existed at baseline, touched here)"]
  C4["C4 — Server HTTP layer (context)"]
  NEW1 -->|"POST /v1/jobs/{id}/answers (answers a job's own questions)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-runner | End-to-end feature runner (dev-side client that drives the server's HTTP API) | `server/scripts/e2e-runner.ts` (modified, committed); `server/scripts/e2e-runner-job-questions.test.ts` (added, committed); `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted) | No. C16 is claimed; no agreed component covers `server/scripts/`. |
| C4 (context only) | Server HTTP layer | not changed in this milestone | Claimed by no M63zzo entry; crossed into by the runner's request only |

Notes:
- The claimed component C16 has no files in this change set. Its agreed location is `server/src/jobs/`, and no path under that location appears in the diff or in `git status`.
- `NEW-e2e-runner` is not a C16 file: `e2e-runner.ts` and both test files import nothing from `server/src/` (the only `from` imports are `node:*` modules and `./e2e-runner`), and the runner talks to the server only over HTTP.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-runner | C4 (HTTP) | `POST /v1/jobs/{id}/answers` with body `{ answers: [{ question, option }] }`, sent when a job's `waiting_for` is `"answers"` | `server/scripts/e2e-runner.ts`, added branch `if (job.waiting_for === "answers") { await answerJobQuestions(id, job); ... }` and `await call("POST", \`/v1/jobs/${id}/answers\`, { answers })`. The route is exercised on the server side by `server/src/http/featureJobHandoffPrompts.test.ts` (line 196). |

Other HTTP calls the runner makes (`POST /v1/projects`, `POST /v1/features`, `GET /v1/features/{id}`, `GET /v1/jobs/{id}`, `POST /v1/jobs/{id}/approve`, `GET`/`POST /v1/jobs/{id}/sign-off…`, `POST /v1/jobs/{id}/package/{answer}`) are present in `e2e-runner.ts` but are not changed by this milestone's diff, so they are not counted as edges observed here.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown report at the repository root, outside `.harness/`. No agreed component or observed system responsibility; it reads as a document, not as system code. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report at the repository root, outside `.harness/`. Same reason as above. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note at the repository root. Not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note at the repository root. Not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note at the repository root. Not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note at the repository root. Not system code. |

## Claim vs Observation

- Claimed `C16` (Jobs and projects, `server/src/jobs/`): no file in the change set is under `server/src/jobs/`, and no file in the change set constitutes C16's responsibilities. C16 is not listed under `## Components` in `.harness/architecture.md` (the section holds C1–C15); it appears only in decision entries (for example D-M36-1 and D-M53-1).
- Observed `NEW-e2e-runner` (`server/scripts/`): not claimed by this milestone.
- `server/scripts/e2e-runner-package.test.ts` is uncommitted (untracked in `git status`) and its header refers to M63zx / FR144, not M63zzo. It is included in the change set because `git status --porcelain` shows it, and it is attributed to `NEW-e2e-runner` on the same basis as the committed runner files.
