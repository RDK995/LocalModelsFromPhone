# As Built — M63zzh

Baseline: 988d24329fc50f0aaf00dddb9b9e7f1780c8e7ca
Change source: git diff 988d24329fc50f0aaf00dddb9b9e7f1780c8e7ca HEAD (plus `git status --porcelain`, which showed four untracked entries outside `.harness/`; listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -.->|"test only: jobsRedGate.test.ts imports createServer from ./server"| C4
```

No product-code edge crosses a component boundary in this milestone. The new correction step (`importCorrections.ts`) is called from inside `JobService` in `jobs.ts`, both in C16.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (location `server/src/jobs/`, defined in Decisions D-M36-1, not under `## Components`) | `server/src/jobs/jobs.ts` (M); `server/src/jobs/importCorrections.ts` (A); `server/src/jobs/importCorrections.test.ts` (A); `server/src/http/jobsRedGate.test.ts` (M, tests C16 job step-definition behaviour through the job API) | Yes (Claimed Components: C16) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test code) | C4 | Test imports `createServer` and `setValidToken` from `./server` and drives the job API over HTTP. Test only; no product code path. | `server/src/http/jobsRedGate.test.ts:6` (`import { createServer, setValidToken, type OllamaStateClient } from "./server";`) |

Not drawn as edges:
- `server/src/jobs/jobs.ts:28` imports `./importCorrections` and calls `correctStepFileImports(repaired.files)` (line ~1866). Both ends are C16, so this is internal to the component.
- `server/src/jobs/importCorrections.ts` has no import statements. It depends on nothing.
- `server/src/http/jobsRedGate.test.ts:7-8` imports `../jobs/createProject` and `../jobs/stepDefinitions` (both C16). Internal to C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked, not in the commit range) | Test for the e2e runner's package-request answers (FR144/AC142, milestone M63zx per its header). It is not part of the M63zzh commits, and no agreed component covers the e2e test tooling under `server/scripts/`. |
| `reports/M51 series audit.md` (untracked) | Markdown report, not system code. No agreed component owns documents. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report, not system code. No agreed component owns documents. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes, not system code. No agreed component owns documents. |

## Claim vs Observation

No mismatch.

Notes (record facts, not mismatches):
- C16 is not listed under `## Components` in `.harness/architecture.md`, which ends at C15. It is defined in Decisions entry D-M36-1 (line 668) with Location `server/src/jobs/`. The observed files sit at that location.
- The M63zzh-AC4 test (`server/src/http/jobsRedGate.test.ts`) lives in the C4 folder but tests C16 behaviour. It is attributed to C16 by content.
- No file in the change set constitutes C1–C15 or a new component. No `NEW-` component was observed.
