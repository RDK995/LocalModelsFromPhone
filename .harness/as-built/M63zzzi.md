# As Built — M63zzzi

Baseline: 17356efc0ec5e8e9ef9146b5c3aed6d8ed536b21
Change source: git diff 17356efc0ec5e8e9ef9146b5c3aed6d8ed536b21 HEAD (range 330babe6), plus `git status --porcelain` (uncommitted files included below)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (server/scripts/ test tooling; server/fixtures/plan-replies/)"]
  C16 -->|"type import PlanReplyFixture (planReplay.ts:8)"| C9
  C9 -->|"fixture reply files on disk, written by plan-replay-collect.ts:195, read by planReplay.ts:27"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server/src/jobs/) | 7: `server/src/jobs/jobs.ts` (M), `server/src/jobs/planAccept.ts` (A), `server/src/jobs/planAccept.test.ts` (A), `server/src/jobs/planReplay.ts` (A), `server/src/jobs/planReplay.test.ts` (A), `server/src/jobs/taskPlanPlaceholder.ts` (M), `server/src/jobs/taskPlanScenarioFiles.ts` (M) | Yes (Architecture field) |
| C9 | Mac ops tooling (test tooling in server/scripts/, per D-M63zi-1 and D-M63zs-1) | 59: `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-driver.test.ts` (M), `server/scripts/e2e-driver-sessions.ts` (M), `server/scripts/e2e-driver-sessions.test.ts` (M), `server/scripts/plan-replay-collect.ts` (A), `server/scripts/plan-replay-collect.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (untracked, not committed), `server/fixtures/plan-replies/accepted.json` (A), and 51 files under `server/fixtures/plan-replies/replies/` (A) | Yes (Architecture field) |

Notes on attribution:
- The 51 reply fixtures and `accepted.json` are a replay corpus. They are written by the C9 collect script and read by C16's `planReplay.ts`. They are attributed to C9 because the milestone's writer is C9 tooling; C16 is the reader.
- `server/scripts/e2e-runner-package.test.ts` is untracked. It tests `server/scripts/e2e-runner.ts`, which is not changed in this milestone.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/planReplay.ts`) | C9 (`server/scripts/plan-replay-collect.ts`) | Compile-time type import of `PlanReplyFixture` (type only; no runtime call) | `planReplay.ts:8`: `import type { PlanReplyFixture } from "../../scripts/plan-replay-collect";` |
| C9 (`server/scripts/plan-replay-collect.ts`) | C16 (`server/src/jobs/planReplay.ts`) | Fixture JSON files on disk. The collect script writes one file per reply; the replay reads a directory of them. The fixture directory path is passed in as a parameter. The literal path does not appear in `planReplay.ts`. | Write: `plan-replay-collect.ts:195` `writeFileSync(path, JSON.stringify(f, null, 2) ...)`. Read: `planReplay.ts:27` `readdirSync(dir)` and `planReplay.ts:6` import of `readFileSync, readdirSync` |

Checked and not drawn:
- `server/src/jobs/jobs.ts` now calls `acceptPlanReply` and `diskFilesView` from `./planAccept` (`jobs.ts`, `import { acceptPlanReply, diskFilesView, type PlanAcceptEvent } from "./planAccept";`). Both files are C16, so this is internal to C16.
- `server/scripts/e2e-driver.ts` imports `addRunReplies` from `./plan-replay-collect` (line 58). Both files are C9, so this is internal to C9.
- `server/scripts/e2e-driver.ts` contains `spawn(...)` calls (lines 209, 525, 648, 688) and URL constants (lines 63-64). It contains no `fetch(` call in the changed file, so no HTTP edge to C4 is drawn from the diff. The spawned command is an external process, not a component.
- `planReplay.ts` imports `allowList`, `createProject` and `planAccept`, all C16 files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Markdown report outside `.harness/`. Not system code. It does not match any agreed component's responsibility. Contents not inspected. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report outside `.harness/`. Not system code. It does not match any agreed component's responsibility. Contents not inspected. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes folder outside `.harness/`. Not system code. Its contents were not enumerated. |

## Claim vs Observation

- Claimed C16 and C9 are both present in the diff. No component is observed that was not claimed. No claimed component is absent from the diff.
- C16 is claimed, but `architecture.md` has no `### C16` entry under `## Components`. C16 is defined only in deviation D-M36-1 (line 668 onward). The component list in `## Components` ends at C15.
- The change set includes uncommitted files, outside the commit rule: `server/scripts/e2e-runner-package.test.ts` (C9) and the three untracked entries listed under Unmapped Files.
