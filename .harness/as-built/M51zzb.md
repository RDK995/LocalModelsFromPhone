# As Built — M51zzb

Baseline: 8e4dab933a30e432c68b6ead26d9af8a813c27dd
Change source: git diff 8e4dab933a30e432c68b6ead26d9af8a813c27dd HEAD (branch m51zzb-phone-sent-back-note, HEAD 06544c4). `git status --porcelain` was empty: no uncommitted work.
Architecture field claimed: "C1 (phone app job screen); reads the C16 job API field added in M51zza"

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens (job screen)"]
  C16["C16 — Jobs and projects (server/src/jobs, job API wire type)"]
  NEWRB["NEW-review-bench (unplanned) — offline review-bench test script"]
  C16 -->|"JobProposalView.sent_back (wire type in shared/api.ts), read by sentBackNote"| C1
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens (job screen) | `mobile/src/app/job/[id].tsx` (modified); `mobile/src/ui/jobsScreen.ts` (modified); `mobile/src/ui/jobsScreen.test.ts` (modified); `mobile/src/app-routing/jobsScreens.structure.test.ts` (modified) | Yes (named in the Architecture field) |
| C16 | Jobs and projects | `server/src/jobs/scenarios.ts` (modified); `server/src/jobs/scenarios.test.ts` (modified); `shared/api.ts` (modified: adds `sent_back` to `JobProposalView`, the job API wire type) | No. Named only as a field source ("reads the C16 job API field"); not claimed as built in this milestone |
| NEW-review-bench | Offline review-bench test script (provisional) | `server/scripts/review-bench.test.ts` (modified) | No |

Attribution notes:
- C1: the Components list for C1 does not name job screens, but D-M49-1 in `.harness/architecture.md` places phone job screens under C1/C2. The Architecture field also names C1 for the job screen.
- C16: `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in decision D-M36-1 (line ~668) as "Jobs and projects, location `server/src/jobs/`". The files above are attributed to it on that basis.
- `shared/api.ts` is attributed to C16 because the added field is part of the job API response shape (C16's job API per the Architecture field). It is a shared contract file, not a component file.
- NEW-review-bench: no agreed component or decision covers `server/scripts/` bench tooling (no match for "review-bench" in `architecture.md`). Provisional id, one-sentence responsibility: an offline test that checks the review-bench fixture outputs, including refusal by the plain-words rule.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C1 | The job API field `sent_back` on a proposal (type contract only; transport through C2/C4 is not changed by this milestone) | `shared/api.ts` lines 215-216 add `sent_back?: {reasons: ...; output: string}` to `JobProposalView`. `mobile/src/ui/jobsScreen.ts` lines 8-17 `import type {...} from "@shared/api"`, and line ~258 `openProposal(job)?.sent_back?.reasons`. `mobile/src/app/job/[id].tsx` line 20 `import type { JobAnswerInput, JobView, SignOffView } from "@shared/api"` and line ~42 imports `sentBackNote` from `@/ui/jobsScreen`. |

Not drawn:
- Inside C1: `job/[id].tsx` to `jobsScreen.ts` (`sentBackNote` import) is intra-component.
- Inside C16: `scenarios.test.ts` imports `./scenarios` and `./createProject`; intra-component.
- `jobsScreen.ts`, `jobsScreen.test.ts` and `job/[id].tsx` also import or call C2 (`@/api/client`, `@/api/errorMessages`, `approve(clientRef.current, ...)`). Those lines predate this milestone and this milestone's added code does not cross into C2, so no C1 to C2 edge is drawn.
- `server/scripts/review-bench.test.ts` matches the literal text "this new step contains the character" and reads `<job>.record.json` files. This is string and file coupling only. There is no import or call into `server/src/jobs`, so no edge is drawn.
- `jobsScreens.structure.test.ts` reads `job/[id].tsx` source text as a file. Intra-component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All 8 changed files were attributed. |

## Claim vs Observation

- The Architecture field says C16's job API field was "added in M51zza". In this milestone's diff, `shared/api.ts` gains `JobProposalView.sent_back` (lines 215-216), so the wire-type field is added here. At the baseline (M51zza), the server-side store type already carries `sent_back` (`server/src/jobs/jobStore.ts`, line ~95, and `server/src/jobs/jobs.ts`), but `shared/api.ts` did not have it.
- C16 is changed by this milestone (`server/src/jobs/scenarios.ts` with a new `firstSpecialOutsideQuotes` function and an amended `NEW_STEP_PLAIN_WORDS_RULE`; its test file; and `shared/api.ts`). The claim names C16 only as a field source, not as a component built or changed in this milestone.
- `NEW-review-bench` (`server/scripts/review-bench.test.ts`, 5 lines changed) is observed and is not in the claim.
