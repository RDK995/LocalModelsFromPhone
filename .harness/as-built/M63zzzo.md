# As Built — M63zzzo

Baseline: edd161dba1ae45ffb11de6fc4eeb7bd462fc470e
Change source: git diff edd161dba1ae45ffb11de6fc4eeb7bd462fc470e HEAD (committed, 7 files); git status --porcelain for uncommitted work (17 untracked entries; one attributed to C9, 16 under Unmapped)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (uncommitted e2e test tooling)"]
  C16 -->|"test harness imports createServer, setValidToken from ./server and drives the real routes"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M); server/src/jobs/taskRedGreen.ts (M); server/src/jobs/redTestShape.ts (M); server/src/jobs/redTestShape.test.ts (M); server/src/jobs/taskRedGreen.test.ts (M); server/src/http/jobsOutOfTaskFault.test.ts (A); server/src/http/jobsRedInstall.test.ts (A) | Yes (Architecture field: C16). Note: C16 has no entry in architecture.md `## Components`; it is defined by D-M36-1 (line 668) and extended by D-M53-1, D-M54-1, D-M55-1, D-M57-1, D-M58-1, D-M63zh-1, D-M63zi-1. |
| C9 | Mac ops tooling (test tooling role) | server/scripts/e2e-runner-package.test.ts (untracked, not in commit range) | No. Attribution rests on D-M63zi-1 (line 739), which places e2e test tooling in server/scripts/ under C9's role. |
| C4 | Server HTTP layer | not changed; referenced only as context by two test files | Context only |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | Test harness creates the real server and sets its token, then drives its routes | server/src/http/jobsRedInstall.test.ts: `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; server/src/http/jobsOutOfTaskFault.test.ts: `require("./server")` |

Internal calls within C16 (jobs.ts to taskRedGreen.ts `checkRedStage`, taskRedGreen.ts to redTestShape.ts `outOfTaskDecision`, taskRedGreen.ts to workerActions.ts `checkCommandInWorktree`) are inside one component and are not drawn as boundary crossings.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md (untracked) | A markdown audit report at repo root; not code and not a responsibility of any agreed component. |
| reports/Model roles and upgrade options.md (untracked) | A markdown research report at repo root; not code and not a responsibility of any agreed component. |
| research_notes/Model roles and upgrade options/ (untracked directory: claude_tier_routing.md, job_model_candidates.md, review_chat_research_models.md, runtime_reliability_levers.md) | Research notes; not code and not a responsibility of any agreed component. |
| server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__plan-1.json | Untracked recorded model reply (JSON) for a job plan step. Likely part of C16's replay material, but its owner and purpose were not confirmed from the file. |
| server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__split-1.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__split-2.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T19-44-39-431Z-rbu9pd__30a7f91b__plan-1.json | Same as above (plan step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T19-44-39-431Z-rbu9pd__30a7f91b__split-1.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T19-44-39-431Z-rbu9pd__30a7f91b__split-2.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T20-40-12-856Z-44zbdm__4b3f4261__plan-1.json | Same as above (plan step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__plan-1.json | Same as above (plan step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__split-1.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__split-2.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T21-48-31-247Z-c0sinu__93fdfa37__plan-1.json | Same as above (plan step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T21-48-31-247Z-c0sinu__93fdfa37__split-1.json | Same as above (split step reply). |
| server/fixtures/plan-replies/replies/2026-11-09T21-48-31-247Z-c0sinu__93fdfa37__split-2.json | Same as above (split step reply). |

## Claim vs Observation

- Claimed C16: the diff contains C16 files (7 committed files under server/src/jobs/ and server/src/http/). Matches.
- C16 is claimed but has no entry in architecture.md `## Components` (which lists C1 to C15). Its definition sits in decision records D-M36-1 and later.
- Observed C9 (server/scripts/e2e-runner-package.test.ts): not claimed by this milestone. It is untracked, outside the commit range, and its header cites M63zx / FR144 / AC142, not M63zzzo.
- Observed C4 is context only. No C4 source file changed in this milestone.
- Untracked fixture replies, reports and research notes (16 entries, see Unmapped) are outside the commit range of this milestone and were not attributed to any component.
