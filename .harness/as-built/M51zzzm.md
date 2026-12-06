# As Built — M51zzzm

Baseline: 562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f
Change source: git diff 562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f HEAD (branch m51zzzm-delete-all-small-link), plus git status --porcelain (uncommitted entries recorded under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, not in change set)"]
  C1 -->|"delete-dead request: handleDeleteDead -> confirmDeleteDead(..., clientRef.current, filter) -> client.deleteDeadJobs"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/jobs.tsx` (M); `mobile/src/app-routing/jobsDeleteDeadLink.structure.test.ts` (A) | Yes |
| C2 | App server client | none in the change set (context only: `mobile/src/api/client.ts` line 565 `deleteDeadJobs`, unchanged in this milestone) | Yes |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Delete-dead request (`deleteDeadJobs(project, confirm)`) issued from the Jobs screen footer handler | `mobile/src/app/jobs.tsx` line 30 `import { createAPIClient } from "@/api/expoFetchClient"`; footer `onPress={handleDeleteDead}` in the diff; `mobile/src/ui/jobDelete.ts` line 9 `import { ServerError, type APIClient } from "@/api/client"` and line 94 `client.deleteDeadJobs(filter, true)` / `client.deleteDeadJobs(filter)`; the new test asserts `confirmDeleteDead(askWithAlert(...), clientRef.current, filter)` in `jobsDeleteDeadLink.structure.test.ts` |

This edge is pre-existing. The milestone moved the trigger element (button in the list header to a text link in the list footer) and did not change the call path or the C2 file.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (git status --porcelain) document at repository root. Not committed on this milestone's branch. Not system code for any component. |
| `reports/Model roles and upgrade options.md` | Untracked (git status --porcelain) document at repository root. Not committed on this milestone's branch. Not system code for any component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (git status --porcelain), research note. Not system code for any component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (git status --porcelain), research note. Not system code for any component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (git status --porcelain), research note. Not system code for any component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (git status --porcelain), research note. Not system code for any component. |

Files attributed: 2 of 8 (2 committed files to C1; 6 untracked documents under Unmapped).

Note for the reviewer, not a claim: the `## Components` section of `.harness/architecture.md` lists C1 to C15 only. Decision D-M36-1 names a server component C16 (jobs and projects) for the job lifecycle. This milestone changes no server file, so C16 is not observed here.

## Claim vs Observation

- C2 (App server client) is claimed in the milestone's Architecture field. The change set contains no file that constitutes C2; `mobile/src/api/client.ts` is not in the diff. C2 appears above as context only.

No other mismatch. C1 is claimed and observed.
