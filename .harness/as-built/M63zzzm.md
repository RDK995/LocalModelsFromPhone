# As Built — M63zzzm

Baseline: 8ea69ef9e6bd79837df94ec8d13694af6983c397
Change source: `git diff 8ea69ef9e6bd79837df94ec8d13694af6983c397 HEAD` (5 tracked files, commits `54137789` and `cbeae3d9`; `4453d0ee` changed no files outside `.harness/`) plus `git status --porcelain` (13 untracked files, uncommitted). `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (not claimed)"]
  C16 -->|"in-process test: createServer; POST /v1/jobs, POST /v1/jobs/{id}/approve"| C4
```

Not drawn:
- `server/src/jobs/taskRedGreen.ts` imports `./redTestShape` (line 14), and `redTestShape.ts` imports `./taskGuards` and `./taskPlan` (lines 10-11). These are inside C16 and are not boundary crossings.
- `server/scripts/e2e-runner-package.test.ts` imports `./e2e-runner` (intra C9 tooling). Its header says it runs against a stub server on a loopback port, so no edge to C4 is drawn for it.
- `jobsRedTestShape.test.ts` passes `fakeOllama` as the `ollama` option (lines 14-15, 55). It is a test double for the C7 interface, and no call into C7 code was found, so no C7 edge is drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/redTestShape.ts` (M); `server/src/jobs/redTestShape.test.ts` (M); `server/src/jobs/taskRedGreen.ts` (M); `server/src/jobs/taskRedGreen.test.ts` (M); `server/src/http/jobsRedTestShape.test.ts` (M, sits under C4's path but exercises C16's job red stage through C4 routes); `server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__{plan-1,split-1,split-2}.json` and `…2026-11-09T19-44-39-431Z-rbu9pd__30a7f91b__{plan-1,split-1,split-2}.json` (untracked, 6 files) | Yes (`C16` in the Architecture field) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, 1 file) | No |
| C4 | Server HTTP layer | none changed; context only (imported by the C16 test) | No (not claimed for this milestone) |

Attribution note: `C16` is the id in the milestone's Architecture field. In `architecture.md`, `C16` is defined only in `### D-M36-1` (line 668, Location `server/src/jobs/`). It has no entry under `## Components`, which lists C1–C15.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedTestShape.test.ts`) | C4 (`server/src/http/server.ts`) | In-process test drives the server's HTTP routes: `POST /v1/jobs` and `POST /v1/jobs/{id}/approve`, plus `GET /v1/jobs/{id}` | Line 4 `import { createServer, … } from "./server"`; line 55 `createServer({ ollama: fakeOllama, … })`; lines 115, 121, 127, 132 `post("/v1/jobs")` and `post(\`/v1/jobs/${job.id}/approve\`)` |

Only one cross-component edge was found in this milestone's change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Report document. No system responsibility; not code. |
| `reports/Model roles and upgrade options.md` (untracked) | Report document. No system responsibility; not code. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Research note. No system responsibility; not code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Research note. No system responsibility; not code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Research note. No system responsibility; not code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Research note. No system responsibility; not code. |

Files attributed: 12 of 18 (5 tracked changed, 7 untracked server files, 6 documents unmapped).

## Claim vs Observation

- Claimed `C16`: found. Five tracked files and six untracked fixture files constitute C16's red-stage checks and their tests.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`, untracked): not claimed for this milestone. Its header names `M63zx / FR144 / AC142`, not M63zzzm, and it is not in either milestone commit.
- Uncommitted work at record time: 13 untracked files (1 test under `server/scripts/`, 6 plan-reply fixtures, 6 documents). The milestone's commits contain only the 5 tracked files. Those 13 files are included above because `git status --porcelain` shows them, and their provenance is stated per file.
- `C16` has no entry under `## Components` in `architecture.md`. Its definition and Location are in `### D-M36-1` (line 668) and later deviation records.
- Pre-existing lines in `server/src/jobs/redTestShape.test.ts` (lines 15-23, the `FASO38_SOURCE` and `IMPORTS_PAGE_SOURCE` fixture strings and the stray `describe('Welcome page', …)` lines at 16 and 23) are not in this milestone's diff hunks (the diff begins at line 200). `git blame` attributes them to `b7450e05f`.
