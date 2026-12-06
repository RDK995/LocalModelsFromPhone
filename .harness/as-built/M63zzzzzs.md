# As Built — M63zzzzzs

Baseline: 151d3e117ca80dcdcbaf1bf3ba8bcbf3fb4e5f31
Change source: git diff 151d3e117ca80dcdcbaf1bf3ba8bcbf3fb4e5f31 HEAD (commit f0af6681, M63zzzzzs T1), plus `git status --porcelain` for uncommitted work outside `.harness/`. HEAD at record time: d2b420aa.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (test tooling role)"]
```

No edge is drawn. Neither component's changed files import, call, spawn or request another component's files (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M), `server/src/jobs/checkMenuClassAttr.test.ts` (A), `server/check-menu/typescript/ken-menu.steps.ts` (M) | Yes |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1 / D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked) | No |

Attribution notes:
- `ken-menu.steps.ts` is attributed to C16 by inference. It is the TypeScript step file that `checkMenu.ts` names as `MENU_STEP_FILE` (`checkMenu.ts` lines 4 and 452), and no agreed component names the check menu's step file directly. The architecture text does not name it.
- `e2e-runner-package.test.ts` is attributed to C9 by its location (`server/scripts/`) and by D-M63zi-1 / D-M63zs-1, which place Mac-side test tooling there. Its header cites M63zx / FR144. It is not in the milestone's commit range.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None. | The three committed files import only `./checkMenu`, `./createProject`, `./scenarios` and `./packageInstall` (all C16) and `bun:test`. `checkMenu.ts` reads `server/check-menu/...` by path (lines 452-453) inside C16. The e2e test file imports `./e2e-runner` (C9 tooling) and `bun:test`, `node:*` only. |

Not drawn: the e2e test file starts a loopback stub (`server/scripts/e2e-runner-package.test.ts` lines 75-103, `hostname: "127.0.0.1"`) that answers route strings such as `GET /v1/jobs/j1` and `POST /v1/jobs/j1/sign-off/approve`. Those strings mirror the C4 route contract. The test file issues no request to the real C4 or C16, so no C9 → C4 edge is drawn.

## Unmapped Files

Uncommitted work outside `.harness/`, found by `git status --porcelain`. None of these is in the milestone's commit range.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Empty file (0 bytes). The name matches no agreed component or responsibility. Not in the commit range. |
| `server/fixtures/plan-replies/replies/*.json` (34 files, dated 2026-11-11 to 2026-11-15) | Recorded planning-model replies, uncommitted. They look like e2e-run captures, but the files do not say which component they feed. Not attributed. |
| `server/fixtures/red-tests/tests/*.json` (18 files, dated 2026-11-11 to 2026-11-15) | Recorded red-test outputs, uncommitted. Same reason as above. Not attributed. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `reports/linkedin-graphic-src/` (5 files) | Reports and marketing graphics. No agreed component covers them. |
| `research_notes/Model roles and upgrade options/` (4 files) | Research notes. No agreed component covers them. |

Counts: 67 untracked files outside `.harness/` are unmapped. Of these, 66 are listed above under the group rows and 1 is `orkerTurn.ts`.

## Claim vs Observation

- Claimed `C16`: observed, with 3 committed files. Match.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`, uncommitted): not in the Architecture field for M63zzzzzs. Mismatch.
- Uncommitted work exists outside `.harness/`: 67 untracked files, listed under Unmapped Files. The commit range covers 3 files only.
- Edges: no edge is claimed or observed for this milestone.
