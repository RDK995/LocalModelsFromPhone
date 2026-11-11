# As Built — M63zzzzn

Baseline: 093c49d690fa263024ea99aa57c5c7c5d88a2f26
Change source: git diff 093c49d6 HEAD (committed, 10 files), plus `git status --porcelain` for uncommitted and untracked paths (1 attributed, 19 unmapped)

Architecture field claimed: C16

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (unplanned for this milestone)"]
  C16 -->|"test imports createServer and drives /v1/jobs routes in-process"| C4
```

Notes on the diagram:
- Only one component-to-component edge is drawn. Imports between files inside C16 (for example `jobs.ts` to `planAccept.ts`, `runTogetherPaths.ts` to `requestPaths.ts`) are internal and not drawn.
- `planAcceptRunTogether.test.ts` has a type-only import from `server/scripts/plan-replay-collect.ts`. That target is not attributed to any agreed component, so it is listed under Edges Observed but not drawn.
- C9 has no edge: its only changed file (`server/scripts/e2e-runner-package.test.ts`) imports `./e2e-runner` and talks to a stub server on loopback, not to C4 or C16.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `kits/typescript/biome.json`; `server/src/jobs/jobs.ts`; `server/src/jobs/planAccept.ts`; `server/src/jobs/requestPaths.ts`; `server/src/jobs/runTogetherPaths.ts`; `server/src/jobs/planAcceptRequestFiles.test.ts`; `server/src/jobs/planAcceptRunTogether.test.ts`; `server/src/jobs/requestPaths.test.ts`; `server/src/jobs/runTogetherPaths.test.ts`; `server/src/http/jobsPlanRequestFiles.test.ts` (all committed in the range) | Yes |
| C9 | Mac ops tooling (test scripts role, per D-M63zi-1) | `server/scripts/e2e-runner-package.test.ts` (untracked; header cites M63zx) | No |

Attribution basis for C16 (no `C16` entry exists under `## Components`, which ends at C15; its definition is decision D-M36-1, Location `server/src/jobs/`):
- `kits/typescript/biome.json` is a starter-kit template file. D-M36-1 places kit templates under `kits/<language>/` inside C16.
- `jobs.ts` (one added line, `request: job.request` in the plan-accept context), `planAccept.ts` (new request-named file step and run-together cut), `requestPaths.ts` and `runTogetherPaths.ts` (new pure helpers) are job plan-acceptance code under `server/src/jobs/`.
- The `*.test.ts` files exercise those functions. `jobsPlanRequestFiles.test.ts` sits in `server/src/http/` (C4's folder) but drives C16 through the job routes; it is attributed to C16 by content.

No `NEW-` component was identified. The new behaviour (cutting run-together plan entries, adding request-named files, the kit's Biome Tailwind setting) reads as C16 plan-acceptance and kit-template responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test: `jobsPlanRequestFiles.test.ts`) | C4 (`server/src/http/server.ts` via `createServer`) | In-process call to `createServer`, then HTTP requests to job routes | `server/src/http/jobsPlanRequestFiles.test.ts` line 5 `import { createServer, ... } from "./server"`; line 47 `createServer({`; route strings `/v1/jobs`, `/v1/jobs/${id}`, `/v1/jobs/${id}/approve` |
| C16 (test: `planAcceptRunTogether.test.ts`) | `server/scripts/plan-replay-collect.ts` (target not attributed; type-only, not drawn) | Type import of `PlanReplyFixture` | `server/src/jobs/planAcceptRunTogether.test.ts` line 5 `import type { PlanReplyFixture } from "../../scripts/plan-replay-collect"` |

Not observed (checked and absent from the diff): any C16 import of or call to C5, C6, C7, C12 or C13; any new network or process spawn in the changed files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. Name matches no agreed responsibility; no file references it. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json` | Untracked replay capture. Data, not code; not established which test reads it. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json` | Untracked replay capture, as above. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json` | Untracked replay capture, as above. |
| `server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a2.json` | Untracked replay capture, as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t1-a1.json` | Untracked replay capture, as above. |
| `reports/M51 series audit.md` | Untracked document; not code, no component responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked document; not code, no component responsibility. |
| `reports/linkedin-graphic-src/` | Untracked media source folder; not code. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file; not code. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file; not code. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file; not code. |
| `research_notes/Model roles and upgrade options/` | Untracked notes folder; not code. |

## Claim vs Observation

- C9 (Mac ops tooling) is observed through `server/scripts/e2e-runner-package.test.ts`, which is untracked and not part of the committed range. It is not in the milestone's Architecture field (C16 only).
- C16 is claimed and observed.
- C16 has no entry under `## Components` in `architecture.md` (the section ends at C15); it is defined only in decision D-M36-1. This is recorded as a fact about the document, not a judgement.
