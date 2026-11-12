# As Built — M63zzzzr

Baseline: a4a5bc490273bf0ce3ad78323c6ade568ef2ee66
Change source: git diff a4a5bc490273bf0ce3ad78323c6ade568ef2ee66 HEAD (branch m63zzzzr-red-outside-read-any-fail, HEAD 181abc7b), excluding `.harness/`, plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (server/scripts/, uncommitted, not in milestone commits)"]
```

No edge is drawn. Every changed file in the milestone commits sits in C16, and the imports from those files resolve to other files in `server/src/jobs/` (see Edges Observed). The uncommitted C9 test file has no cross-component import or request in the portion read (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/redCrash.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/taskRedGreenClimbing.test.ts` (M), `server/src/jobs/redOutsideRead.test.ts` (A), `server/fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt` (A, fixture read by the new test) | Yes (`Claimed Components: C16`) |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, header cites M63zx; not in the milestone's commits) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | No cross-component edge in the milestone commits. | Imports in `taskRedGreen.ts` (lines 8-19) are Node built-ins or `./taskChecks`, `./projects`, `./allowList`, `./redCrash`, `./redContent`, `./redTestShape`, `./taskGuards`, `./taskPlan`, `./trimOutput`, `./workerActions`, all in `server/src/jobs/`. Imports in `redOutsideRead.test.ts` (lines 1-7) are `bun:test`, Node built-ins, and `./taskRedGreen`, `./redCrash`, `./createProject`, all in `server/src/jobs/`. `redCrash.ts` imports only `path` (`resolve`). |

Intra-C16 imports, for reference only (not drawn at component level): `taskRedGreen.ts` → `redCrash.ts` (`outsideEnoentReads`, `outsideReadsReason`, and the older helpers); `redOutsideRead.test.ts` → `taskRedGreen.ts`, `redCrash.ts`, `createProject.ts`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, uncommitted, zero bytes (`ls -la`: 0 bytes, mtime 10 Nov 20:15). The name does not match any agreed component file, and an empty file has no responsibility to read. |
| `server/fixtures/plan-replies/replies/*.json` (16 untracked files: 2026-11-11 runs c5c5u1, zuagv3, v8tuaq, 7ucvha) | Uncommitted run-recorded fixtures. Not part of the milestone's commits; this record does not establish which milestone owns them, so they are not attributed. |
| `server/fixtures/red-tests/tests/*.json` (11 untracked files: 2026-11-11 runs c5c5u1, zuagv3, v8tuaq, 7c22cb48, cb130003, 49a94db8, 9542ee89) | Same as above: uncommitted run-recorded fixtures, owning milestone not established by this change set. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (6 untracked entries) | Untracked documents and media outside `server/` and `.harness/`. No code responsibility of any agreed or new component. |
| `research_notes/Model roles and upgrade options/` (1 untracked directory) | Untracked notes outside `server/` and `.harness/`. No code responsibility of any agreed or new component. |

## Claim vs Observation

- C9 was observed (uncommitted `server/scripts/e2e-runner-package.test.ts`, header cites M63zx, not a file of this milestone's commits) but was not in `Claimed Components` for M63zzzzr.
- Uncommitted work exists outside `.harness/` (35 untracked entries listed under Unmapped Files, plus 1 attributed to C9 above). The milestone's own commits contain only the five files attributed to C16.
- Claimed C16 was observed: the milestone's five committed files (`redCrash.ts`, `taskRedGreen.ts`, `taskRedGreenClimbing.test.ts`, `redOutsideRead.test.ts`, and the red-outputs fixture) all sit in `server/src/jobs/` or `server/fixtures/red-outputs/`.

## Counts

- Files attributed: 6 of 41 entries in the change set (5 committed plus 1 uncommitted C9 test file). The 35 remaining entries are listed under Unmapped Files.
- Components observed: C16 (committed), C9 (uncommitted, unclaimed).
- Cross-component edges observed: 0.
