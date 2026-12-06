# As Built — M63zzzzk

Baseline: ce196aff376028b1da2731b0af46d7c31a2ceed4
Change source: git diff ce196aff376028b1da2731b0af46d7c31a2ceed4 HEAD (branch m63zzzzk-root-render-act-test-setup, HEAD 8375d26e)

Scope note: the committed change set is 6 files, all under `server/`. `git status --porcelain` (excluding `.harness/`) also shows 27 untracked paths; they are listed under Unmapped Files and are not counted as this milestone's code.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only: imports createServer, drives the job lifecycle through it"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (M): JobService attempt set-up calls `domPreloadForTest` after a reset and records the root-render wrap event. `server/src/jobs/redContent.ts` (M): red content check calls `wrapRootRenders` and turns the test down when uncertain. `server/src/jobs/taskRedGreen.ts` (M): red stage writes the wrapped source and carries `rootRendersWrapped`. `server/src/jobs/redRootRender.ts` (A): pure rewrite of bare React root renders into `act(...)` with an `act` import. `server/src/jobs/redRootRender.test.ts` (A): unit tests for the rewrite and for the content-check integration. `server/src/http/jobsFreshRetryTestSetup.test.ts` (A): test that the test set-up returns after a reset, run through `createServer` (file sits in C4's folder, behaviour is C16's) | Yes |

Legend for file status: (A) added, (M) modified. Attribution of `redRootRender.ts` to C16 rather than a NEW component: it is a red-test check inside the job lifecycle's red stage, in C16's own folder; no separate responsibility outside C16 is constituted.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test file `jobsFreshRetryTestSetup.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only import of `createServer` and `setValidToken`; the test drives job requests through the server's routes with an injected fake chat client | `server/src/http/jobsFreshRetryTestSetup.test.ts:5` (`import { createServer, setValidToken, type OllamaStateClient } from "./server";`) |

Not drawn:
- Intra-C16 imports added by the diff (`jobs.ts` imports `./redRootRender`, `redContent.ts` imports `./redRootRender`, `taskRedGreen.ts` already imports `./redContent`). These stay inside C16 and are not component boundary crossings.
- Pre-existing C16 imports of C6 and C7 types (`server/src/jobs/jobs.ts:9-10`). They are present before the baseline and the diff does not touch those lines, so they are not edges of this milestone.
- No production code in the diff calls C5, C6, C7, C12, C13 or any other component. `redRootRender.ts` has no imports.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Untracked, mtime 2026-11-10, before the baseline. Caller states it is not this milestone's work. Excluded; not read. |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Untracked, mtime 2026-11-07, before the baseline. Caller states it is not this milestone's work. Excluded; not read. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json` | Untracked fixture. Caller states `server/fixtures/**` pre-dates the baseline. Filename timestamp (07:47 on 2026-11-11) is earlier than the baseline commit time (2026-11-11 15:57 UTC). Excluded. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json` | Same as above. Excluded. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json` | Same as above. Excluded. |
| `server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a2.json` | Same as above. Excluded. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t1-a1.json` | Same as above. Excluded. |
| `reports/M51 series audit.md` (untracked) | Untracked documentation. Not code and not a component responsibility. Not in the committed diff. Unmapped. |
| `reports/Model roles and upgrade options.md` (untracked) | Same as above. |
| `reports/linkedin-graphic-src/` (untracked, 5 files: `anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html`) | Untracked graphics source. Not a component responsibility. Unmapped. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked) | Untracked rendered graphics. Unmapped. |
| `research_notes/Model roles and upgrade options/` (untracked, 4 files) | Untracked research notes. Not a component responsibility. Unmapped. |

Counts: 6 committed code files, all attributed. 27 untracked non-`.harness` paths: 13 excluded per the caller's note and timestamps, 14 unmapped as documentation and graphics.

## Claim vs Observation

No mismatch.

Claimed `C16`: the diff contains C16 (six files under `server/src/jobs/` and one test under `server/src/http/`, all carrying C16 behaviour).
Observed `C16`: claimed.
Observed no other component. No production file in the diff sits in `server/src/http/`, `server/src/models/`, `server/src/generations/`, `server/src/ollama/`, `server/src/web/`, `search/` or `mobile/`.
