# As Built — M63zzzzh

Baseline: 8c46cc8837dfc9bc542b22ed85cb23d02961918c
Change source: git diff 8c46cc8837dfc9bc542b22ed85cb23d02961918c HEAD (committed range, 5 files), plus git status --porcelain for uncommitted work outside .harness/ (15 entries)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
```

No edge to another component is drawn. Every changed file in the committed range lives in `server/src/jobs/`, and every import in those files is a same-folder (`./`) import. No changed file imports, calls or requests another component's code.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/planAccept.ts` (M); `server/src/jobs/redPaths.ts` (M); `server/src/jobs/planAcceptNewScenarioFiles.test.ts` (A); `server/src/jobs/redClimbingAlias.test.ts` (A); `server/src/jobs/redClimbingAliasReplay.test.ts` (A) | Yes (milestone Architecture: C16) |

No NEW-* component observed. The committed change set contains no file whose responsibility falls outside C16's agreed location and responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | No cross-component edge observed | Same-folder imports only: `planAccept.ts` imports `./projectPath`, `./settledCommandScenarios`, `./taskPlanScenarioFiles`, `./taskPlanPlaceholder`, `./taskPlan`, `./scenarios`, `./keepsWorkingFold`, `./planProjectCommand`, `./taskPlanDerive`; `redPaths.ts` imports `./projectPath`, `./redTestShape`; `redClimbingAlias.test.ts` imports `./redPaths`; `redClimbingAliasReplay.test.ts` imports `./redContent`; `planAcceptNewScenarioFiles.test.ts` imports `./planAccept`, `./planReplay`, `./allowList`, `./createProject`, `./taskPlan`, `./scenarios` |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. Sits in C16's folder, but the file has no content and the name matches no responsibility I can verify. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, 206 lines. Tests the e2e runner's package-request answering (its header cites M63zx / FR144 / AC142). It is outside this milestone's committed range and outside C16's location, and no agreed component covers the e2e runner. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json` | Untracked fixture recording, run id `c5c5u1`. Not in the committed range. The diagnosis run cited by M63zzzzh is `dv17lz`, so attribution to this milestone is not established. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json` | As above (fixture, run `c5c5u1`). |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json` | As above (fixture, run `c5c5u1`). |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json` | As above (fixture, run `c5c5u1`). |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json` | As above (fixture, run `c5c5u1`). |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json` | As above (fixture, run `c5c5u1`). |
| `reports/M51 series audit.md` | Untracked, outside `server/`, `mobile/` and `search/`. A report document, not system code. No agreed component covers it. |
| `reports/Model roles and upgrade options.md` | Untracked report document, as above. |
| `reports/linkedin-graphic-src/` | Untracked directory of report assets, as above. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked report asset, as above. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked report asset, as above. |
| `reports/linkedin-self-fixing-loop.png` | Untracked report asset, as above. |
| `research_notes/Model roles and upgrade options/` | Untracked directory of research notes. Not system code. |

## Claim vs Observation

No mismatch.

Component level: the only claimed component (C16) is observed, and the only observed component (C16) is claimed.

Not a component claim, recorded for the reviewer: the committed range is 5 files (276 insertions, 2 deletions). The status shows 15 untracked entries outside `.harness/` (see Unmapped Files), none of them in the committed range. Two of them sit in the committed-code neighbourhood: `server/src/jobs/orkerTurn.ts` (empty, in C16's folder) and `server/scripts/e2e-runner-package.test.ts` (test code, outside C16's folder).
