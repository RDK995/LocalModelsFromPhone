# As Built — M63zzzzzzbb

Baseline: 7d5b890dc0736137a3bd360f382df61af46595d7
Change source: git diff 7d5b890dc0736137a3bd360f382df61af46595d7 HEAD (5 committed non-harness files), plus git status --porcelain -uall (88 uncommitted non-harness files, all listed under Unmapped Files or attributed below)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (test files only in this milestone)"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (test-server / e2e scripts, uncommitted)"]
  C4 -->|"test imports createProject and hasScreenKit; drives the job API"| C16
```

C9 has no edge in this milestone: its one uncommitted file imports only `./e2e-runner`, which is outside the change set and not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/screenKitLay.ts` (M), `server/src/jobs/screenKitPackages.test.ts` (A) | Yes (Architecture field). No `### C16` entry in `## Components`; defined by D-M36-1 and later decision records, Location `server/src/jobs/`. |
| C4 | Server HTTP layer | `server/src/http/jobsScreenKitFallback.test.ts` (A, test only), `server/src/http/jobsScreenKitPackages.test.ts` (A, test only) | Yes (Architecture field) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test code imports C16 modules and exercises the job API through `createServer` | `server/src/http/jobsScreenKitFallback.test.ts`: `import { createProject } from "../jobs/createProject";` and `import { hasScreenKit } from "../jobs/screenKitLay";`. `server/src/http/jobsScreenKitPackages.test.ts`: `import { createProject } from "../jobs/createProject";`. Both import `createServer` from `./server` (C4). No production C4 file changed in this milestone. |

Not drawn as edges (within one component, or not crossing a boundary): `server/src/jobs/jobs.ts` imports `hasScreenKit`, `isScreenKitPackage`, `SCREEN_KIT_CONTEXT_LINE`, `screenKitPackageVersion` from `./screenKitLay` (C16 to C16). `server/src/jobs/screenKitLay.ts` reads `kits/typescript-screen/package.json` through `kitsDir()` (a file read of the repository's kit template, not a call to another component). No new call to C7, C5, C6 or any other component appears in the diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes (mtime 2026-11-10). No content to attribute. The name resembles `workerTurn.ts` (C16) but nothing in it can be read as C16 code. |
| `server/fixtures/plan-replies/replies/*.json` (46 files, untracked) | Recorded model-reply fixtures with run-id-style filenames. The milestone's responsibilities do not include them, and their contents were not inspected for attribution. Dated 2026-11-11 to 2026-11-15. |
| `server/fixtures/red-tests/tests/*.json` (26 files, untracked) | Recorded red-test fixtures, same situation as above. Dated 2026-11-11 to 2026-11-15. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` (untracked) | Documents, not system code. |
| `reports/linkedin-graphic-src/` (5 files: `anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html`, untracked) | Graphic-generation source, not system code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked) | Media, not system code. |
| `research_notes/Model roles and upgrade options/` (4 files, untracked) | Research notes, not system code. |

Attributed: 6 of 93 (5 committed, 1 untracked). Unmapped: 87 of 93.

## Claim vs Observation

- C4 is claimed. The milestone's only C4-located files are two test files (`server/src/http/jobsScreenKitFallback.test.ts`, `server/src/http/jobsScreenKitPackages.test.ts`). No production C4 file is in the diff.
- C16 is claimed and observed. The document has no `### C16` entry under `## Components`; the C16 definition is in D-M36-1 and later decision records.
- C9 is observed (one untracked test file under `server/scripts/`) and was not claimed.
- 88 non-harness files were uncommitted at record time. The change set above includes them; 87 are Unmapped and 1 is attributed to C9.
