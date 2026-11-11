# As Built — M63zzzzd

Baseline: 86bb6eb6c98806922da826f38efc89270f85c97e
Change source: git diff 86bb6eb6c98806922da826f38efc89270f85c97e HEAD (8 files, commits 1c3d9ad9, a4e86fc6, f65fb7d2, 7882639f) plus `git status --porcelain` (uncommitted, 9 untracked entries outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C4 -->|"test harness calls createServer and drives the job routes"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M), server/src/jobs/redContent.ts (M), server/src/jobs/redEndings.ts (A), server/src/jobs/redEndings.test.ts (A), server/src/jobs/taskChecks.ts (M), server/src/jobs/taskRedGreen.ts (M), server/src/http/jobsRedEndings.test.ts (A), server/src/http/jobsRedScenariosClash.test.ts (A) | Yes (Architecture field: C16) |

Notes on C16 attribution:
- C16 is defined in `.harness/architecture.md` under `### D-M36-1` (line 668), not in the `## Components` section, which lists C1 to C15 only. The attribution uses the D-M36-1 responsibility text (job lifecycle, FR65-FR77).
- `server/src/jobs/redEndings.ts` is a pure path-ending correction used by the red stage of the job lifecycle. It has no import outside `server/src/jobs/` (imports: `path`, `./projectPath`). It was read as a sub-module of C16, not as a new component.
- The two `server/src/http/*.test.ts` files are tests of C16 behaviour. They live under `server/src/http/` because they call `createServer` (C4) to reach the job routes.
- No NEW-<name> component was observed in the committed change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (context) | C16 | Test harness imports `createServer` and `setValidToken` from the HTTP layer and drives job endpoints; no production code in C4 changed | `server/src/http/jobsRedEndings.test.ts:5-6`, `server/src/http/jobsRedScenariosClash.test.ts:5-6` |

Edges not drawn:
- Within C16, new code calls existing C16 functions (`runTaskChecks` from `taskChecks.ts` in `jobs.ts` `scenariosClash`; `correctFileEndings` from `redEndings.ts` in `redContent.ts`). These are internal to C16 and are not component boundaries.
- `jobs.ts` lines 9-10 import types from `../generations/manager` (C6) and `../ollama/client` (C7). These lines are pre-existing and were not changed in this milestone, so no edge to C6 or C7 is drawn from this milestone's code.
- Runtime calls from C16 to project test commands (run via the worktree shell) are not a component boundary in the architecture and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Untracked and empty; the name matches no agreed responsibility and no milestone commit. Possibly a truncated or stray filename. Not part of the committed change set. |
| `server/scripts/e2e-runner-package.test.ts` (untracked, 206 lines) | Untracked; its header says M63zx / FR144 / AC142 (the e2e runner's package-request answers). It is harness tooling for the e2e runner, not one of C1 to C16, and it is not in this milestone's commits. |
| `reports/M51 series audit.md` (untracked) | Document under `reports/`; no component responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | Document under `reports/`; no component responsibility. |
| `reports/linkedin-graphic-src/` (untracked directory; contents not inspected) | Graphic source under `reports/`; no component responsibility. |
| `reports/linkedin-self-fixing-loop.gif` (untracked) | Media file under `reports/`; no component responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` (untracked) | Media file under `reports/`; no component responsibility. |
| `reports/linkedin-self-fixing-loop.png` (untracked) | Media file under `reports/`; no component responsibility. |
| `research_notes/Model roles and upgrade options/` (untracked directory; contents not inspected) | Research notes; no component responsibility. |

## Claim vs Observation

- Claimed C16: observed. The committed diff contains server/src/jobs/ changes that implement the red-stage ending correction (FR200 (1)) and the red-test clash return (FR200 (2)), within C16's job-lifecycle responsibility.
- Observed C16: claimed.
- Untracked files outside `.harness/` (9 entries, listed above) are present in the working tree and are not in the milestone's commits. None is attributed to a component.
- Documentary note, not a claim mismatch: the id C16 has its definition in the D-M36-1 deviation record, not in the `## Components` section of `architecture.md`.

Counts: Files attributed 8 of 17 (8 committed files, all to C16; 9 untracked entries unmapped; a directory entry counted once).
