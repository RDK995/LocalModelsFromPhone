# As Built — M63zzzzzzu

Baseline: f7f993c42bee569a4fdd67764a978e90da7193d6
Change source: git diff f7f993c42bee569a4fdd67764a978e90da7193d6 HEAD (branch m63zzzzzzu-cant-show-card; commits db9cee1f, c8ae8e48, 8d51c600)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C4["C4 — Server HTTP layer (context, not touched by this milestone)"]
  C1 -->|"carryOn() and stop() calls into the client (carryOnJob, stop)"| C2
  C2 -->|"POST /v1/jobs/{id}/carry-on"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/job/[id].tsx (added can't-show card, Carry on and Stop buttons); mobile/src/ui/jobsScreen.ts (carryOn action, CANT_SHOW_WAIT_TEXT, CantShowWait, cantShowWait()); mobile/src/ui/jobProgress.ts (carried_on_without_answer event line); mobile/src/ui/jobsScreen.test.ts; mobile/src/ui/jobProgress.test.ts; mobile/src/app-routing/jobsScreens.structure.test.ts | Yes (C1, Realises FR1–FR22 set; this milestone adds FR257 behaviour) |
| C2 | App server client | mobile/src/api/client.ts (carryOnJob); mobile/src/api/clientJobCarryOn.test.ts | Yes (C2) |
| C4 (context) | Server HTTP layer | not in this change set; the route `/v1/jobs/{id}/carry-on` is defined at server/src/http/jobRoutes.ts:418 from an earlier milestone (M63zzzzzzt). Shown only because C2 issues a request to it. | Not claimed by this milestone |

No `NEW-*` component was observed. Every committed file in the change set maps to C1 or C2.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job screen calls the carry-on action, which calls the client's `carryOnJob`; the same screen already calls `stop()` through the client | mobile/src/app/job/[id].tsx: `carryOn` and `cantShowWait` imported from the jobs screen helpers; `onPress={() => runConfirmable((c) => carryOn(clientRef.current, job.id, c))}` on `testID="job-cant-show-carry-on"`. mobile/src/ui/jobsScreen.ts: `carryOn(client: Pick<APIClient, "carryOnJob">, …)` returns `act(() => client.carryOnJob(jobId, confirm))`. |
| C2 | C4 (context) | HTTP POST to the carry-on route, body `{}` or `{"confirm": true}` | mobile/src/api/client.ts:629: `this.jobCall("POST", \`/v1/jobs/${encodeURIComponent(id)}/carry-on\`, "carry on job", …)`. Route exists at server/src/http/jobRoutes.ts:418. |

Not drawn: `carried_on_without_answer` appears in mobile/src/ui/jobProgress.ts and in server/src/jobs/jobs.ts. That is a shared event-kind string, not an import, call or request, so no edge is drawn for it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked, 0 bytes, mtime Nov 10. Not in the commit range. The name has no link to the can't-show card or carry-on. Not this milestone's work on the evidence available. |
| server/scripts/e2e-runner-package.test.ts | Untracked, mtime Nov 7. Not in the commit range. It tests the e2e runner's package answers (an earlier milestone's topic). Not attributed to this milestone. |

Other untracked paths in `git status --porcelain` (reports/, research_notes/, server/fixtures/plan-replies/, server/fixtures/red-tests/) are outside this milestone's commits and not related to its responsibilities. They were not attributed and are not counted below.

## Claim vs Observation

- Claimed C1 and C2: both observed in the diff, so no component-level mismatch.
- Location of C1 in architecture.md is `mobile/app/` (expo-router routes). The route file this milestone changed is `mobile/src/app/job/[id].tsx`, which is under `mobile/src/app/`. The file is still C1's responsibility; the path differs from the recorded Location.
- Git change set counts: 8 of 8 files attributed (the commit range, `.harness/` excluded). Git status showed no uncommitted tracked changes under `mobile/` or `server/src`. Two untracked files are listed under Unmapped.
