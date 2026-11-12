TASK M63zzzzo-T4b — restore the space in redMissingImport.test.ts's redTestShape import (packet append-only fix for T4)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one whitespace character on one stated line.

Read first: .harness/tasks/_M63zzzzo-rules.txt (session hard rules; obey all).

Context: the working tree holds T4's uncommitted change (server/src/jobs/taskRedGreen.ts, jobs.ts, redMissingImport.ts,
redMissingImport.test.ts, server/src/http/jobsRedMissingImport.test.ts). T4 was asked to append only to
server/src/jobs/redMissingImport.test.ts but changed its existing line
  import { outOfTaskPaths, testUsesTaskFiles } from "./redTestShape";
to
  import { outOfTaskPaths,testUsesTaskFiles } from "./redTestShape";

Goal: put that line back exactly as `import { outOfTaskPaths, testUsesTaskFiles } from "./redTestShape";`. Change nothing else.
After the edit, `git diff HEAD -- server/src/jobs/redMissingImport.test.ts` must show no removed line (only added lines).

Acceptance Criteria:
- The diff of redMissingImport.test.ts against HEAD has zero lines starting with "-" (other than the "---" header).
- The tests below pass.

Relevant Files:
- server/src/jobs/redMissingImport.test.ts

Files Allowed To Change:
- server/src/jobs/redMissingImport.test.ts

Constraints:
- One-character change only. No other file. Do not weaken tests.

Tests:
- cd server && bun test src/jobs/redMissingImport.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzo-T4b-worker.log.
