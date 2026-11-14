# As Built — M63zzzzzi

Baseline: c8a931d9e809646d2150fbe0f09c6fe3984c2b42
Change source: git diff c8a931d9e809646d2150fbe0f09c6fe3984c2b42 HEAD (5 committed files) plus uncommitted work from git status --porcelain (25 files). `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (FR226 loop re-check lives in server/scripts, C9 role per D-M63zs-1)"]
  T4["C4 test copy on 127.0.0.1:7799 (context, pre-existing, not in change set)"]
  C9 -->|"steps.restart(feature, true, runId) from fixBuilt(); test server spawned by createSteps"| T4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test tooling in server/scripts, C9 role per D-M63zs-1) | server/scripts/e2e-driver-core.ts (M); server/scripts/e2e-driver.ts (M); server/scripts/e2e-round-log.ts (M); server/scripts/e2e-driver-recheck.test.ts (A); server/scripts/e2e-round-log-recheck.test.ts (A); server/scripts/e2e-runner-package.test.ts (untracked); server/fixtures/plan-replies/replies/*.json (17 untracked); server/fixtures/red-tests/tests/*.json (6 untracked) | Yes (Claimed Components: C9) |
| C4 test copy | Test-server copy of C4/C16, context only | none in change set; reached through restart | No (pre-existing context, see D-M63zi-1) |

No NEW-* component was observed. The re-check behaviour (FR226) is inside the existing C9 test tooling and is not a new responsibility on this reading.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-driver-core.ts, runLoop/fixBuilt) | C4 test copy | Restart request for the test server after a re-check is queued | server/scripts/e2e-driver-core.ts: `await attempt("restart", () => steps.restart(feature, true, runId || undefined));` inside fixBuilt(); restart implemented at server/scripts/e2e-driver.ts line 510 (createSteps), which spawns the process (spawn at line 240) |

Internal calls within C9 are not drawn (component level only): e2e-driver.ts imports runLoop/alertText from e2e-driver-core.ts (line 49), passedFeatures from e2e-round-log.ts (line 63), and passes passedBefore, fixesSinceRecheck and onFixCount into runLoop (run(), around line 828). Re-check state is persisted as <state-dir>/recheck.json by writeRecheckCount (e2e-driver.ts), a file rather than a component.

The new test server stub in e2e-runner-package.test.ts (Bun.serve on 127.0.0.1, port 0) is an in-test mock of the app server routes, not a call into C4; no edge is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked, empty (wc -l reports 0). Name does not match any agreed responsibility; the nearby tracked file is server/src/jobs/workerTurn.ts, but no link between them is evident from the file itself. |
| reports/M51 series audit.md | Untracked report document; not system code, no component responsibility. |
| reports/Model roles and upgrade options.md | Untracked report document; not system code. |
| reports/linkedin-graphic-src/anim.js, capture.ts, gen4.py, gen5.py, self-fixing-loop.html | Untracked graphic-generation sources for a report artifact; not system code. |
| reports/linkedin-self-fixing-loop.gif, .mp4, .png | Untracked rendered media; not system code. |
| research_notes/Model roles and upgrade options/*.md (4 files) | Untracked research notes; not system code. |

Attribution count: 29 of 44 files attributed to C9. The 15 unattributed files are the rows above.

## Claim vs Observation

- Claimed C9 (Location `ops/`): the diff contains C9-role code, but none of its files are under `ops/`. All are under `server/scripts/`, which D-M63zi-1 and D-M63zs-1 name as C9 role. The C9 Responsibility text does not list the loop re-check; that behaviour is covered only by D-M63zs-1 (the loop driver as C9 role).
- Uncommitted work present at HEAD (outside the commit rule): server/scripts/e2e-runner-package.test.ts (its header cites M63zx / FR144 in its header, not this milestone's id), 23 fixture JSON files (17 plan-replies, 6 red-tests), server/src/jobs/orkerTurn.ts (empty), and 14 report/research files.
- No component was observed that was not claimed. No claimed component other than C9 was present in the diff.
