# As Built — M63zzzzi

Baseline: 014c233981ac53c1ef43d1323dd0947ac458a0ff
Change source: git diff 014c233981ac53c1ef43d1323dd0947ac458a0ff HEAD (committed, 11 files under server/) plus git status --porcelain (uncommitted and untracked, 20 entries outside .harness/). HEAD at record time: f158312c.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  NEW1["NEW-e2e-harness (unplanned)"]
  C16 -->|"test imports createServer, setValidToken (job routes over HTTP)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M), server/src/jobs/redContent.ts (M), server/src/jobs/redTestShape.ts (M), server/src/jobs/taskRedGreen.ts (M), server/src/jobs/redUnrenderedProps.ts (A), server/src/jobs/redUnrenderedProps.test.ts (A), server/src/jobs/redUnrenderedPropsReplay.test.ts (A), server/src/jobs/unitFailingFiles.ts (A), server/src/jobs/unitFailingFiles.test.ts (A), server/src/http/jobsRedAlreadyDone.test.ts (A, located in C4's folder), server/src/http/jobsRedForcedSendBack.test.ts (A, located in C4's folder) | Yes |
| NEW-e2e-harness | End-to-end runner tests (provisional; responsibility: tests of the harness-side e2e runner package) | server/scripts/e2e-runner-package.test.ts (untracked) | No |
| C4 (context only) | Server HTTP layer | not changed in this milestone; crossed into by two C16 test files | Yes (claimed by the architecture, not part of this milestone's claim) |

Notes on attribution:
- The two `server/src/http/*.test.ts` files sit in C4's folder but exercise the job lifecycle (`POST` job flow with red-test send-back and "already done" outcomes). Attributed to C16 by responsibility.
- C16 is not listed under `## Components` in `.harness/architecture.md` (that section defines C1 to C15). C16 is defined in decision D-M36-1 (`.harness/architecture.md`, around line 668) and reused by D-M53-1 and D-M54-1.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (tests in server/src/http/) | C4 | Test drives `createServer` and `setValidToken` from the HTTP layer | `server/src/http/jobsRedAlreadyDone.test.ts:5` and `server/src/http/jobsRedForcedSendBack.test.ts:5`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn:
- Intra-C16 imports (for example `server/src/jobs/jobs.ts:42` `import { unitFailingFiles } from "./unitFailingFiles";`, `server/src/jobs/redContent.ts:10` `import { unrenderedPropsComponent, unrenderedPropsReason } from "./redUnrenderedProps";`, `server/src/jobs/taskRedGreen.ts:14` `import { redContentCheck } from "./redContent";`) stay inside C16 and are not component boundaries.
- `server/src/jobs/jobs.ts` imports `OllamaChatClient` and `OllamaChatRequest` types from `../ollama/client` and `../generations/manager` (C7 and C6), but those import lines are unchanged in this diff (pre-existing), and no new call into C7 or C6 was found in the diff. Not drawn as a milestone edge.
- `server/scripts/e2e-runner-package.test.ts` imports `execFileSync` from `node:child_process` (line 2) and `./e2e-runner` (line 6). The call targets of `execFileSync` were not read, and no call into C16 or any other agreed component was found in this file. No edge drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts (untracked) | Zero bytes. No responsibility can be read from it. The name matches no agreed component and no existing module. |
| server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json (untracked) | Recorded model reply from a run. No reader in this change set was identified. |
| server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json (untracked) | Same as above. |
| server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json (untracked) | Same as above. |
| server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json (untracked) | Same as above. |
| server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json (untracked) | Recorded red-test reply from a run. Its attempt is not among those read by `server/src/jobs/redUnrenderedPropsReplay.test.ts` (which loads `2026-11-11T08-48-27-072Z-zuagv3__49a94db8__<attempt>.json`). |
| server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json (untracked) | Same as above. |
| server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json (untracked) | Same as above. |
| server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json (untracked) | Recorded red-test reply. The replay test loader is named by attempt, but this attempt was not confirmed as loaded. |
| server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json (untracked) | Recorded red-test reply from a run. No reader in this change set identified. |
| server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a2.json (untracked) | Same as above. |
| server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t1-a1.json (untracked) | Same as above. |
| reports/M51 series audit.md (untracked) | Document outside the system's code paths. No link to this milestone found. |
| reports/Model roles and upgrade options.md (untracked) | Document outside the system's code paths. No link to this milestone found. |
| reports/linkedin-graphic-src/ (untracked directory) | Media source outside the system's code paths. No link to this milestone found. |
| reports/linkedin-self-fixing-loop.gif (untracked) | Media outside the system's code paths. No link to this milestone found. |
| reports/linkedin-self-fixing-loop.mp4 (untracked) | Media outside the system's code paths. No link to this milestone found. |
| reports/linkedin-self-fixing-loop.png (untracked) | Media outside the system's code paths. No link to this milestone found. |
| research_notes/Model roles and upgrade options/ (untracked directory) | Research notes outside the system's code paths. No link to this milestone found. |

Tracked fixtures `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t1-a1.json` and `...__t1-a2.json` are read by `server/src/jobs/redUnrenderedPropsReplay.test.ts` (line 10 and the `load` helper). They are tracked and do not appear in the baseline..HEAD name-status, so they are not counted in the change set.

## Claim vs Observation

- Claimed `C16`: the diff contains C16's files (11 committed files under `server/src/jobs/` and `server/src/http/`). Matches the claim.
- Observed `NEW-e2e-harness`: `server/scripts/e2e-runner-package.test.ts` is untracked and is in the change set by the git status rule. Not claimed by this milestone.
- Architecture note: C16 is missing from the `## Components` list in `.harness/architecture.md` (it is defined only in decision D-M36-1 and later decision records).
- No other mismatch.
