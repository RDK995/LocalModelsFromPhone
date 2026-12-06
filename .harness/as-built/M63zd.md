# As Built — M63zd

Baseline: 11185547280cf081ce5032162d4bdf10d42939eb
Change source: git diff 11185547280cf081ce5032162d4bdf10d42939eb HEAD (branch m63zd-job-check-layout; commits ea5757bb, 68a08fcd, 8e4a7223). `git status --porcelain` also showed untracked entries outside `.harness/` (listed under Unmapped Files).

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, pre-existing)"]
  C1 -->|"API client, token and error types"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx`, `mobile/src/ui/CheckStepsText.tsx`, `mobile/src/ui/jobsScreen.ts`, `mobile/src/ui/proposalLineBoxes.test.ts`, `mobile/src/ui/signOffLabels.test.ts`, `mobile/src/app-routing/jobCheckLayout.structure.test.ts`, `mobile/src/app-routing/stepKeywords.structure.test.ts` (modified) | Yes (C1 in Architecture field) |
| C2 | App server client | not changed in this milestone; context only (imported by C1 files) | Not in Architecture field; cited as edge target only |

No `NEW-<name>` component was observed. Every changed file constitutes C1's responsibility (job check approval and sign-off screens, shared check-step rendering, and their tests).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job screen takes the API client factory and the stored token; the job-list logic takes the client type, the error class and the error describer | `mobile/src/app/job/[id].tsx` line 29 `import { getToken } from "@/api/secureStoreToken";` and line 30 `import { createAPIClient } from "@/api/expoFetchClient";`; `mobile/src/ui/jobsScreen.ts` lines 18-20 `import type { APIClient } from "@/api/client";`, `import { ServerError } from "@/api/client";`, `import { describeError } from "@/api/errorMessages";`. These import lines are pre-existing at HEAD in files this milestone changed; they were not added by this milestone's diff. |

Other imports in the changed files (`@shared/api` types, `react-native`, `expo-router`, `bun:test`, `node:fs`) are not components in the architecture and are not drawn. Imports between C1 files (for example `CheckStepsText.tsx` importing `stepKeywords`, and tests importing `./jobsScreen`) are internal to C1 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain` `??`), outside the committed milestone range and outside `.harness/`. Content is a report document, not a responsibility of any agreed or observed component. Not inspected in depth. |
| `reports/Model roles and upgrade options.md` | Untracked (`??`), same reason as above. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (`??`), same reason as above. Not a component responsibility. |

## Claim vs Observation

- No component-level mismatch. The claimed component C1 is present in the diff; no other component was observed in the diff.
- Path note (observation only): C1's Location is `mobile/app/` (expo-router routes). The job screen changed in this milestone is at `mobile/src/app/job/[id].tsx`. No `mobile/app/` directory exists in the repository at HEAD. The file is attributed to C1 on responsibility.
- Path note (observation only): the milestone entry's "Likely files" list names `mobile/src/ui/stepKeywords.ts`, the theme colours module, `mobile/src/app/feature/[id].tsx`, and `mobile/src/ui/featureJobChecks.ts`. None of these appear in the committed range. `mobile/src/ui/stepKeywords.ts` is not changed in this diff; `stepKeywords.structure.test.ts` (an existing test) is changed and reads `feature/[id].tsx` as a fixture.
