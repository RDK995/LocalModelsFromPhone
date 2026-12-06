# As Built — M63zzzzzzz

Baseline: c3eefafeac394ca34fc76e1e24fbe878134b2341
Change source: git diff c3eefafeac394ca34fc76e1e24fbe878134b2341 b597bcb0 -- server/ (task commits dd78679d, ef3c408b, 66fd559b, b597bcb0; HEAD 2a78a6e6 adds only .harness/ changes and is excluded). Untracked files under server/ shown by `git status --porcelain -uall -- server/` are listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -.->|"test only: POST /v1/jobs and POST /v1/jobs/{id}/approve via createServer"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/check-menu/typescript/ken-menu.steps.ts; server/src/jobs/jobs.ts; server/src/jobs/meansStop.ts; server/src/jobs/taskQuestionOptions.ts; server/src/jobs/checkMenuReactPage.test.ts; server/src/jobs/checkMenuReactPageReplay2ievnf.test.ts; server/src/jobs/taskQuestionOptionsMoreContext.test.ts; server/src/http/jobsLockedSameFailureAny.test.ts | Yes (milestone ### Architecture: C16) |

Attribution basis for C16:
- `jobs.ts`, `meansStop.ts`, `taskQuestionOptions.ts`: job lifecycle, task-question options and stop wording, which D-M36-1 places in C16 (`server/src/jobs/`).
- `ken-menu.steps.ts`: the menu check step definitions. Its path is under `server/check-menu/`, which no agreed component names. The tests that exercise it import `MENU_STEP_FILE` and `menuStepFileContent` from `server/src/jobs/checkMenu.ts` (C16), and the file's responsibility is the job's approved-check steps, so it is attributed to C16. No NEW- component was minted for it.
- `jobsLockedSameFailureAny.test.ts` sits under `server/src/http/` (C4's directory) but tests the job same-failure stop (C16 behaviour) through C4 routes.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 (test only) | HTTP requests to `/v1/jobs` and `/v1/jobs/{id}/approve` on a server built by C4's `createServer` | `server/src/http/jobsLockedSameFailureAny.test.ts`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; `fetch(\`http://127.0.0.1:${server.port}${path}\`, ...)`; `api.post("/v1/jobs", ...)`; `api.post(\`/v1/jobs/${id}/approve\`)` |

No production-code edge crosses a component boundary in this milestone. The changed production files import only within `server/src/jobs/` and `server/check-menu/`. Intra-C16 imports are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked (not in any commit), 0 bytes. No content to attribute. Name does not match any agreed responsibility. |
| server/scripts/e2e-runner-package.test.ts | Untracked (not in any commit in the milestone range). Test for the e2e runner package; no link to M63zzzzzzz's commits shown in the diff, so not attributed. |
| server/fixtures/plan-replies/ (72 untracked files, dated 2026-11-11 to 2026-11-20) | Untracked run-output fixtures. None is in the milestone's commit range. Not attributed. |
| server/fixtures/red-tests/ (51 untracked files, dated 2026-11-11 to 2026-11-20) | Untracked run-output fixtures. None is in the milestone's commit range. Not attributed. |

Counts: 8 committed files attributed to C16; 125 untracked files under `server/` (2 non-fixture, 123 fixture: 72 plan-replies, 51 red-tests), all unmapped. Total 133 changed files under `server/`.

## Claim vs Observation

- C16 is claimed and observed. No component-level mismatch.
- C16 is claimed by the milestone, but `architecture.md` `## Components` has entries only for C1 to C15. C16 is defined in decisions D-M36-1 (Location `server/src/jobs/`), D-M53-1 and D-M54-1, not as a `### C16` entry. Observed code is attributed to C16 through those decisions.
- No observed component was unclaimed.
- Untracked `server/src/jobs/orkerTurn.ts` (0 bytes) sits in the jobs directory outside the commit rule; it is listed under Unmapped Files.
