# As Built — M63zzzzzzs

Baseline: 07be303b4f8ad8f21745778016b3f0d4fa6894b2
Change source: git diff 07be303b HEAD (branch m63zzzzzzs-phone-task-question), plus git status --porcelain for uncommitted work

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C4["C4 — Server HTTP layer (context, not in change set)"]
  C1 -->|"answerTaskQuestion(id, choice, confirm?) and getJob reload"| C2
  C2 -->|"POST /v1/jobs/{id}/task-question {choice, confirm?}"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/job/[id].tsx (modified); mobile/src/ui/jobsScreen.ts (modified); mobile/src/ui/jobsScreen.test.ts (modified); mobile/src/ui/jobProgress.test.ts (modified); mobile/src/app-routing/jobsScreens.structure.test.ts (modified) | Yes (architecture field: C1, C2) |
| C2 | App server client | mobile/src/api/client.ts (modified); mobile/src/api/client.test.ts (modified) | Yes (architecture field: C1, C2) |
| C4 | Server HTTP layer | None in the change set. Context only: the route the C2 edge targets is defined at HEAD in server/src/http/jobRoutes.ts:402 (`/v1/jobs/{id}/task-question`), not changed by this milestone. | No. Not claimed, not built here. |

No NEW-* component was observed. Every committed file was attributable to C1 or C2 by path and content.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job page card sends the picked option through `sendTaskAnswer(clientRef.current, job.id, pickedOption, c)`; `answerTaskQuestion` calls `client.answerTaskQuestion(jobId, choice, confirm)` | mobile/src/app/job/[id].tsx (task-question card, Send onPress); mobile/src/ui/jobsScreen.ts (`answerTaskQuestion` and `sendTaskAnswer`, new hunk around lines 433-478); mobile/src/ui/jobsScreen.ts imports `APIClient` and `ServerError` from `@/api/client` (existing) |
| C1 | C2 | After a plain send failure, `sendTaskAnswer` re-loads the job via `loadJob`, which calls the client's `getJob` | mobile/src/ui/jobsScreen.ts (`sendTaskAnswer`, `import { loadJob } from "./jobDelete"`); mobile/src/ui/jobDelete.ts:109 (`loadJob(client: Pick<APIClient, "getJob">, ...)`, pre-existing, not in change set) |
| C2 | C4 (context) | `POST /v1/jobs/{id}/task-question` with body `{choice}` or `{choice, confirm: true}` | mobile/src/api/client.ts (`answerTaskQuestion`, route string at the new hunk around line 622); route defined at HEAD server/src/http/jobRoutes.ts:402. The architecture's I4/I5 names C10 (Tailscale Serve) as a hop between C2 and C4; that hop is not visible in these files, so it is not drawn. |

Intra-component imports (not drawn as edges): `[id].tsx` imports `formatUpdatedAt` from `@/ui/conversationList` and `pendingTaskQuestion`/`sendTaskAnswer` from `@/ui/jobsScreen`; `jobsScreen.ts` imports `./jobDelete`. All are C1 files.

## Unmapped Files

Working-tree files outside `.harness/` that `git status --porcelain --untracked-files=all` reports as uncommitted. None is in the milestone's commits. All 120 are untracked (`??`). No tracked file outside `.harness/` shows as modified.

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Uncommitted, 0 bytes (empty). The name looks like a typo of `workerTurn`, but the file has no content, so no responsibility can be read from it. |
| server/scripts/e2e-runner-package.test.ts (206 lines) | Uncommitted test for the e2e runner's package-request answering. Its header cites M63zx / FR144, not this milestone. No agreed component (C1 to C15) covers the e2e harness. |
| server/fixtures/plan-replies/replies/* (18 files) and server/fixtures/red-tests/tests/* (86 files) | Uncommitted recorded e2e fixtures, dated 2026-11-11 to 2026-11-18. Not this milestone's work, and not a component responsibility. (Counted together: 104 files under server/fixtures.) |
| reports/M51 series audit.md, reports/Model roles and upgrade options.md, reports/linkedin-graphic-src/ (contents), reports/linkedin-self-fixing-loop.gif, .mp4, .png (8 files under reports/ in total, plus the two quoted .md files) | Uncommitted documents and media. Not code in any agreed component. |
| research_notes/Model roles and upgrade options/ (4 files) | Uncommitted research notes. Not code in any agreed component. |

Count of uncommitted untracked files outside `.harness/`: 120. Of these, 2 are code files (one empty) and 118 are fixtures, reports, and notes.

## Claim vs Observation

Component claims: the architecture field names C1 and C2. Both are observed in the committed change set, and no other component is observed as built. No component claim is missing from the diff, and no component is in the diff without a claim.

Not a component claim, recorded for the reviewer: the working tree holds 120 uncommitted files outside `.harness/` (listed under Unmapped Files). The change set as committed (7 files) does not include them.
