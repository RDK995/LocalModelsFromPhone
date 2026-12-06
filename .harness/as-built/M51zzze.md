# As Built — M51zzze

Baseline: 977368f1c27871cace36425c0b5b65599c15daeb
Change source: git diff 977368f1c27871cace36425c0b5b65599c15daeb HEAD (HEAD = 769e0b35, branch m51zzze-job-questions-one-at-a-time), plus git status --porcelain for uncommitted work

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C1 -->|"submitAnswers + createAPIClient: one Send of all answers (POST job answers)"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (modified), `mobile/src/ui/jobQuestionFlow.ts` (new), `mobile/src/ui/jobQuestionFlow.test.ts` (new), `mobile/src/app-routing/jobQuestionFlow.structure.test.ts` (new) | Yes (claimed as the only component) |

No `NEW-*` component was observed. The step logic in `jobQuestionFlow.ts` (one question at a time, Back, check page, single Send) sits under C1's `mobile/src/ui/` location and its "phone screens" responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | One Send of all answers to the Mac: `handleSend` calls `submitAnswers(clientRef.current, job.id, answersToSend(questions, flow), ...)` | `mobile/src/app/job/[id].tsx` imports `createAPIClient` from `@/api/expoFetchClient` and `submitAnswers` from `@/ui/jobsScreen`; `mobile/src/ui/jobsScreen.ts` line 18-19 imports `APIClient` and `ServerError` from `@/api/client`. This crossing existed before M51zzze; the milestone changed the arguments built for it. |
| C1 (test) | C2 | Test-only import of the error type | `mobile/src/ui/jobQuestionFlow.test.ts` line 7 `import { ServerError } from "@/api/client";` and line 8 `describeError` from `@/api/errorMessages` |

Not drawn as edges: `mobile/src/ui/jobQuestionFlow.ts` imports `@shared/api` (type only) and `./jobsScreen` (inside C1). `mobile/src/app/job/[id].tsx` imports `getToken` from `@/api/secureStoreToken` (C3 territory); that import line is unchanged in this milestone, so it is not drawn as a milestone edge.

No edge from this milestone reaches C4 through C7 directly; the server was not changed.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (git status). A report document, not part of the phone app or server. No agreed component covers project reports. |
| `reports/Model roles and upgrade options.md` | Untracked (git status). A report document, not part of any component. |
| `research_notes/Model roles and upgrade options/` (directory, untracked) | Untracked (git status). Research notes; contents not inspected. No agreed component covers research notes. |

Excluded per instructions: `.harness/` (including `.harness/evidence/M51zzze-review.log`, untracked) is the harness's own record.

## Claim vs Observation

- Claimed C1: observed in the diff (4 files, see Components Observed). No component-level mismatch.
- Observed C1 was claimed. No `NEW-*` or unclaimed `C<n>` observed.
- `.harness/architecture.md` contains no mention of FR92. The C1 entry's `Realises:` line (`FR1, FR2, FR3, FR5, FR6, FR7, FR8, FR9, FR10, FR13, FR16, FR18, FR20, FR22`) does not list FR92. The milestone's code header comments cite FR92 (`mobile/src/app/job/[id].tsx`, `mobile/src/ui/jobQuestionFlow.ts`). This is an architecture-document observation, not a component mismatch.
- Untracked files under `reports/` and `research_notes/` are present in the working tree at record time; they are recorded under Unmapped Files and are not part of the milestone's code change set.
