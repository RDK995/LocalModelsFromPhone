# As Built — M63zzzzzzw

Baseline: d8ee9f2f1d4235346108220d8abbce66a1ab8c98
Change source: git diff d8ee9f2f1d4235346108220d8abbce66a1ab8c98 HEAD (committed range, HEAD 5727235a), plus `git status --porcelain` for uncommitted work. `.harness/` excluded throughout.

Architecture field as given: C16 (jobs and projects, `server/src/jobs/`). Note: `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in deviation D-M36-1 (line 668) and later D-M53-1 to D-M63zs-1, not in `## Components`.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (uncommitted file, not in commit range)"]
  C16 -->|"test-only: imports createServer and drives /v1/jobs routes"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/check-menu/typescript/ken-menu.steps.ts` (M); `server/src/jobs/checkMenu.ts` (M); `server/src/jobs/jobs.ts` (M); `server/src/jobs/lockedFailure.ts` (M); `server/src/jobs/checkMenuMoveGroup.test.ts` (M); `server/src/jobs/checkMenuConsole.test.ts` (A); `server/src/jobs/checkMenuImpossibleOrder.test.ts` (A); `server/src/http/jobsImpossibleCheck.test.ts` (A, test of C16 job lifecycle, placed under `http/`); `server/src/http/scenarioReviewMenuInteraction.test.ts` (M, 2-line test change, test of C16 job review, placed under `http/`) | Yes (Architecture field: C16) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, not in commit range; test of the e2e runner, role per D-M63zs-1) | No |
| NEW | none | none | — |

Notes on attribution:
- `server/check-menu/typescript/ken-menu.steps.ts` sits outside C16's Location (`server/src/jobs/`). It is attributed to C16 because `checkMenu.ts` reads it by path (`checkMenu.ts:478-482`) and copies it to a job's working copy as `features/steps/ken-menu.steps.ts` (`MENU_STEP_FILE`). Its responsibility is the FR66 check menu, which C16 holds.
- The two `server/src/http/` test files are attributed to C16 because their subject is the job lifecycle, not the HTTP layer. Their only C4 contact is the `createServer` import.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 (context) | Test code creates the C4 server and posts to `/v1/jobs` routes | `server/src/http/jobsImpossibleCheck.test.ts:11` (`import { createServer, setValidToken } from "./server"`), lines 65-66 and 104 (`fetch` to `/v1/jobs`); `server/src/http/scenarioReviewMenuInteraction.test.ts:5` (`import { createServer, ... } from "./server"`), line 81 (`post("/v1/jobs", ...)`) |

Edges not drawn:
- `jobs.ts` imports `./lockedFailure` (line 7) and `checkMenu.ts` imports `./scenarios` and `./packageInstall` (lines 11-12). These are inside C16 and are not boundary crossings.
- `checkMenu.ts` reads `ken-menu.steps.ts` by path (lines 478-482). Inside C16 (see note above).
- The `jobs.ts` FR259 (3) block (`jobs.ts` around line 3387) calls `impossibleCheckOf` from `lockedFailure.ts`. Inside C16.
- `checkMenuConsole.test.ts:65` spawns `cucumber-js` in a project folder. This is C16 running the project's check, not a crossing into another component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes (mtime 2026-11-10 20:15). No content, so no responsibility can be read. Path is under C16 but attribution is not derivable. |
| `server/fixtures/plan-replies/replies/*.json` (63 files, untracked) | Untracked test fixtures, not in the milestone's commit range. Not part of this milestone's change set. |
| `server/fixtures/red-tests/tests/*.json` (41 files, untracked) | Same as above. |
| `reports/*`, `research_notes/*` (about 14 untracked files, e.g. `reports/M51 series audit.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/`) | Untracked documents and media outside `server/` and `architecture`-described components. Not part of this milestone's change set. |

Tracked files with uncommitted modifications outside `.harness/`: none (`git status --porcelain` shows only untracked entries outside `.harness/`).

## Claim vs Observation

- Claimed C16: the diff contains C16 files (9 committed files plus the observed set above). Matches.
- Observed but not claimed, C9: `server/scripts/e2e-runner-package.test.ts` is in the working tree and uncommitted. It is not in the commit range `d8ee9f2f..5727235a`, so it is not evidence of M63zzzzzzw work. Recorded here because `git status` shows it.
- Architecture document note (not a code observation): `## Components` in `architecture.md` has no C16 entry. C16 is defined only through deviation D-M36-1 and its successors.
