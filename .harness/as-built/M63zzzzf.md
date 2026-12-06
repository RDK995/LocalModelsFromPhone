# As Built — M63zzzzf

Baseline: 3418ab13a2929136ec601436e0c126b56c725b04
Change source: git diff 3418ab13 HEAD (committed, excluding .harness/) plus git status --porcelain (uncommitted, excluding .harness/)

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-e2e-checkpoint (unplanned)"]
  CTX1["server/scripts/test-server.ts (context, pre-existing, not in change set)"]
  NEW1 -->|"imports moveAside, testServerPaths, assertIsolated, mayBeAlive, readPid"| CTX1
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-checkpoint (provisional) | E2E run resume checkpoint: picks a saved run's own feature and jobs and previews or prepares a resume (FR202) | `server/scripts/e2e-checkpoint.ts` (modified), `server/scripts/e2e-checkpoint-other-project.test.ts` (added) | No. Milestone claims C16. |

Context (not observed as built by this milestone): `server/scripts/test-server.ts` (pre-existing, unchanged).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-checkpoint (`server/scripts/e2e-checkpoint.ts`) | `server/scripts/test-server.ts` (context) | Import of `moveAside`, `testServerPaths`, `assertIsolated`, `mayBeAlive`, `readPid` | `server/scripts/e2e-checkpoint.ts:13` (`import { assertIsolated, mayBeAlive, moveAside, readPid, testServerPaths } from "./test-server"`); also `server/scripts/e2e-checkpoint-other-project.test.ts:8` imports `moveAside` from the same file |

Not drawn: the new test file imports `./e2e-checkpoint` (same component, internal). `e2e-checkpoint.ts` reads and writes JSON record files in `features/`, `jobs/` and `projects.json` under the test home (lines 410-411, 418, 422, 450-451, 551-552). These are file reads and writes with no import, call, spawn or request to any server component, so no edge is drawn to C16 or any other component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` | Uncommitted (untracked). Its header cites M63zx / FR144 / AC142, another milestone. Not part of this milestone's change set as committed. |
| `server/src/jobs/orkerTurn.ts` | Uncommitted (untracked). File name matches no agreed responsibility and no obvious intended component; file has no content (empty). |
| `server/fixtures/plan-replies/replies/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__plan-1.json` | Uncommitted (untracked). Fixture recording of an e2e fix-loop run (run id 66jqk4); not a component. |
| `server/fixtures/plan-replies/replies/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__split-1.json` | Uncommitted (untracked). Same as above (split reply fixture). |
| `server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a1.json` | Uncommitted (untracked). Same as above (red-test fixture). |
| `server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a4.json` | Uncommitted (untracked). Same as above (red-test fixture). |
| `reports/M51 series audit.md` | Uncommitted (untracked). Document outside the server/mobile/search code; no component responsibility. |
| `reports/Model roles and upgrade options.md` | Uncommitted (untracked). Document; no component responsibility. |
| `reports/linkedin-graphic-src/` | Uncommitted (untracked). Graphic source folder; no component responsibility. |
| `reports/linkedin-self-fixing-loop.gif` | Uncommitted (untracked). Media file; no component responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` | Uncommitted (untracked). Media file; no component responsibility. |
| `reports/linkedin-self-fixing-loop.png` | Uncommitted (untracked). Media file; no component responsibility. |
| `research_notes/Model roles and upgrade options/` | Uncommitted (untracked). Research notes; no component responsibility. |

## Claim vs Observation

- Claimed C16 ("Jobs and projects", location `server/src/jobs/`, per architecture.md decision D-M36-1 at line 668; the `## Components` section lists C1 to C15 only): no file in the change set under `server/src/jobs/` is part of this milestone. The only committed code changes are in `server/scripts/`. C16 was not observed.
- Observed NEW-e2e-checkpoint (`server/scripts/e2e-checkpoint.ts`, `server/scripts/e2e-checkpoint-other-project.test.ts`): not claimed by this milestone and not an agreed component.
- Uncommitted files listed under Unmapped are outside the committed change set; they are recorded here because `git status --porcelain` shows them.
