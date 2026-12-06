# As Built — M63zzzzzzh

Baseline: e1bc41b809052e76240725b7ffec9806551906e6
Change source: git diff e1bc41b809052e76240725b7ffec9806551906e6 HEAD (HEAD 6c0b7a03), plus git status --porcelain (uncommitted, non-.harness)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (test file only)"]
  C16["C16 — Jobs and projects"]
  C4 -->|"test imports JobService, TaskLimits and createProject; drives /v1/jobs routes over HTTP"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M); server/src/jobs/meansStop.ts (A); server/src/jobs/meansStop.test.ts (A); server/src/jobs/checkMenu.ts (M); server/src/jobs/checkMenuStorage.test.ts (A); server/check-menu/typescript/ken-menu.steps.ts (M, attributed via checkMenu.ts lines 449-453) | Yes |
| C4 | Server HTTP layer | server/src/http/jobsStopAnswer.test.ts (A, test only; no production file in C4 changed) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (server/src/http/jobsStopAnswer.test.ts) | C16 (server/src/jobs/) | Test imports JobService and TaskLimits from `../jobs/jobs`, and createProject from `../jobs/createProject`; test calls the HTTP server and GET/POST `/v1/jobs/...` routes | jobsStopAnswer.test.ts lines 6-7 (imports); lines 60-61 (fetch helpers); route strings at lines 68, 111, 115, 159, 177, 191 |

Intra-C16 links (not drawn, same component): jobs.ts imports `./meansStop` (jobs.ts line 8 in the diff); meansStop.test.ts imports `./meansStop`; checkMenuStorage.test.ts imports `./checkMenu` and `./createProject`; checkMenu.ts reads `server/check-menu/typescript/ken-menu.steps.ts` by path (checkMenu.ts line 452, `readFileSync` of the menu step file).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked and 0 bytes. No content, so no responsibility can be read from it. |
| server/scripts/e2e-runner-package.test.ts | Untracked, uncommitted. Imports `./e2e-runner`, which is test tooling (D-M63zi-1 places `server/scripts/` under C9's role). Nothing in this milestone's committed change set or its FR245 subject matter links it to this work, so it is not attributed. |
| server/fixtures/plan-replies/replies/*.json (52 files) | Untracked fixture JSON whose names carry job and run ids. Data, not component code; not linked to this milestone's change set. |
| server/fixtures/red-tests/tests/*.json (31 files) | Untracked fixture JSON whose names carry job and run ids. Data, not component code; not linked to this milestone's change set. |
| reports/M51 series audit.md, reports/Model roles and upgrade options.md, reports/linkedin-graphic-src/, reports/linkedin-self-fixing-loop.gif, .mp4, .png, research_notes/Model roles and upgrade options/ | Untracked documents and media. Not code and not part of any agreed component. |

Files attributed: 7 of 99 entries (7 committed, 0 of 92 uncommitted entries).

## Claim vs Observation

- C16: claimed, and the diff contains it (6 files). No mismatch.
- C4: observed only through one test file (server/src/http/jobsStopAnswer.test.ts). C4 is not in the claimed components.
- Location: the check-menu step file (server/check-menu/typescript/ken-menu.steps.ts) sits outside C16's listed Location (`server/src/jobs/`). It is attributed to C16 because checkMenu.ts names and reads it (lines 449-453). The C16 responsibility text in D-M36-1 does not list the check menu.
