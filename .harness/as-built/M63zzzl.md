# As Built — M63zzzl

Baseline: fca375f791339b06c55467f8ef42a4da681e7f29
Change source: git diff fca375f791339b06c55467f8ef42a4da681e7f29 HEAD (committed), plus git status --porcelain (uncommitted, outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (test file only)"]
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (test tooling, uncommitted)"]
  C4 -->|"test drives POST /v1/jobs through createServer; imports createProject, JOB_NUM_CTX"| C16
```

The `C9` node has no edge: its one uncommitted file runs a local stub server and imports only its own folder's `./e2e-runner`.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts`, `server/src/jobs/redTestShape.ts`, `server/src/jobs/redTestShape.test.ts`, `server/src/jobs/taskRedGreen.ts`, `server/src/jobs/taskRedGreen.test.ts`, `server/src/jobs/taskPlanDerive.ts`, `server/src/jobs/taskPlanDerive.test.ts` (7 committed) | Yes |
| C4 | Server HTTP layer | `server/src/http/jobsRedTestShape.test.ts` (1 committed, test only; no production C4 file changed) | No |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (1 untracked, uncommitted; its header cites M63zx, not this milestone) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (test) | C16 | Test drives job creation and approval over HTTP through `createServer`, and imports C16 modules | `server/src/http/jobsRedTestShape.test.ts` lines 5-7 (`createServer` from `./server`; `createProject` from `../jobs/createProject`; `JOB_NUM_CTX`, `JOB_NUM_PREDICT` from `../jobs/jobModel`); line 115 `post("/v1/jobs", ...)`, line 121 `post(`/v1/jobs/${job.id}/approve`)` |

Within-component calls (not drawn, same component C16): `jobs.ts` → `checkRedStage` (`taskRedGreen.ts`, line 37 import, line 3838 call); `taskRedGreen.ts` → `outOfTaskPaths` / `outOfTaskReason` (`redTestShape.ts`, line 14 import, lines 94-95 call); `planAccept.ts` (unchanged, C16) → `derivePlanReply` (`taskPlanDerive.ts`, line 10 import, line 66 call); `taskPlanDerive.ts` → `taskPlan`, `taskGuards`, `planAccept` (imports, lines 8-11).

Not drawn: `taskRedGreen.ts` calls `existsSync(join(worktree, p))` (line 94), a filesystem check, not a component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__plan-1.json` | Untracked recorded model reply, written by the e2e driver's fixture step from run `2026-11-09T18-33-53-308Z-tbjuyo`. Data, not a component's responsibility; not part of this milestone's commits. |
| `server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__split-1.json` | As above (split reply). |
| `server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__split-2.json` | As above (split reply). |
| `reports/M51 series audit.md` | Untracked Markdown report; documentation, not system code. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report; documentation, not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked directory of research notes; documentation, not system code. Contents not enumerated. |

## Claim vs Observation

- Claimed `C16`: observed. Seven committed C16 files under `server/src/jobs/` carry the FR182 (1)-(3) changes.
- Observed `C4` (test file `server/src/http/jobsRedTestShape.test.ts`): not in the milestone's Architecture field.
- Observed `C9` (untracked `server/scripts/e2e-runner-package.test.ts`): not in the milestone's Architecture field; uncommitted at record time.

## Change set totals

Committed (`git diff fca375f7 HEAD`, 8 files, 627 insertions, 15 deletions, all under `server/`): 8 files. Excluding `.harness/` (16 changed entries there, not recorded).
Uncommitted (`git status --porcelain`, outside `.harness/`): 7 entries (1 test file, 3 fixture files, 2 reports, 1 research-notes directory).
Total entries in change set: 15. Attributed: 9. Unmapped: 6.
