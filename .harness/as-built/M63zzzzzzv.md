# As Built — M63zzzzzzv

Baseline: 9e9bfb43bbdb470850c0ab338e77d0be428387c2
Change source: git diff 9e9bfb43 HEAD (5 committed files), plus git status --porcelain for uncommitted work outside `.harness/` (120 untracked entries, 1 attributed).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs)"]
  C9["C9 — Mac ops tooling (test tooling in server/scripts, uncommitted)"]
```

No edge between components is drawn. Every import in the milestone's files resolves inside C16 (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M); `server/src/jobs/settledCommandScenarios.ts` (M); `server/src/jobs/checkMenuAlert.test.ts` (A); `server/src/jobs/planAcceptAlertTextArg.test.ts` (A); `server/check-menu/typescript/ken-menu.steps.ts` (M, outside C16's Location, see Claim vs Observation) | Yes (Architecture field: C16) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, not in the commit range) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None. No import, call, spawn or request in the milestone's files crosses from one component to another. | `server/src/jobs/settledCommandScenarios.ts:2` imports `./checkMenu` (C16 to C16). `server/src/jobs/checkMenu.ts:473-474` names `ken-menu.steps.ts` by path (C16 to a file it owns). `server/src/jobs/jobs.ts:2710` calls `menuStepFileContent` (C16 to C16, outside this milestone's diff). `server/src/jobs/planAcceptAlertTextArg.test.ts` reads `server/fixtures/plan-replies/replies/2026-11-20T07-13-30-430Z-6uslbh__63d72f79__plan-1.json` (test data read, not a component, not drawn). `server/scripts/e2e-runner-package.test.ts:6` imports `./e2e-runner` (C9 to C9 file, `server/scripts/e2e-runner.ts`, not in the change set). |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, mtime 2026-11-10. The name does not match any agreed responsibility and the file has no content. |
| `server/fixtures/plan-replies/replies/*` (63 files, untracked) | Recorded model-reply fixture data from loop runs dated 2026-11-11 to 2026-11-18. Not in the commit range of this milestone. Data, not code; cannot be tied to this milestone from the diff. |
| `server/fixtures/red-tests/tests/*` (41 files, untracked) | Recorded red-test fixture data from loop runs dated 2026-11-11 to 2026-11-18. Not in the commit range of this milestone. Data, not code. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/*`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (10 files, untracked) | Reports and marketing graphics. Not system code; no component responsibility. |
| `research_notes/Model roles and upgrade options/*` (4 files, untracked) | Research notes. Not system code; no component responsibility. |

## Claim vs Observation

- C9 was observed (one untracked file, `server/scripts/e2e-runner-package.test.ts`) and is not in the Claimed Components of this milestone.
- `server/check-menu/typescript/ken-menu.steps.ts` is attributed to C16 by responsibility. Its path is outside C16's Location (`server/src/jobs/`). `checkMenu.ts:4` and `checkMenu.ts:473` tie it to C16 (it is copied into job working copies by `jobs.ts:2710`).
- Working tree has 120 untracked entries outside `.harness/` that are not in the commit range `9e9bfb43..HEAD`. One is attributed to C9 above; 119 are under Unmapped Files.
- Document note: C16 has no `### C16` entry under `## Components` (which ends at C15). Its definition is in `D-M36-1` (`.harness/architecture.md` line 668) and later deviations (D-M53-1 to D-M63zs-1).
