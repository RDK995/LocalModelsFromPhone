# As Built — M63zh

Baseline: 2209e863b8152cba5a08010d9b69d561a80766f3
Change source: git diff 2209e863b8152cba5a08010d9b69d561a80766f3 HEAD (19 commits on the branch), plus `git status --porcelain` (uncommitted, outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, not changed)"]
  C4["C4 — Server HTTP layer (shared/api.ts wire shapes)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16["C16 — Jobs and projects"]
  NEWRB["NEW-review-bench (unplanned)"]
  C1 -->|"getFeature(featureId), listJobs() — job/[id].tsx, feature/[id].tsx"| C2
  C1 -->|"type imports FeatureView, JobView from @shared/api"| C4
  C16 -->|"type import FeatureCheckRun from @shared/api"| C4
  C4 -->|"test imports FeatureStore, createProject (featureTriesStoppedReason, featureApprovedNoStoppedReason)"| C16
  C4 -->|"test imports ModelManager (context)"| C5
  C4 -->|"test imports GenerationManager (context)"| C6
  C4 -->|"test imports OllamaClient (context)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/feature/[id].tsx` (M), `mobile/src/app/job/[id].tsx` (M), `mobile/src/ui/featurePlan.ts` (M), `mobile/src/ui/featureLatestTry.test.ts` (A), `mobile/src/app-routing/featureLatestTry.structure.test.ts` (A), `mobile/src/app-routing/jobEarlierTry.structure.test.ts` (A) | Yes |
| C4 | Server HTTP layer | `server/src/http/featureApprovedNoStoppedReason.test.ts` (A), `server/src/http/featureTriesStoppedReason.test.ts` (A), `server/src/http/jobsActionsServed.test.ts` (M), `server/src/http/jobsJobModel.test.ts` (M), `server/src/http/jobsLibraryStepReplacement.test.ts` (M), `server/src/http/jobsProposals.test.ts` (M), `server/src/http/jobsQueue.test.ts` (M), `server/src/http/jobsRestart.test.ts` (M), `server/src/http/jobsStop.test.ts` (M), `shared/api.ts` (M, wire shapes; attributed to C4 per architecture "wire shapes are declared in shared/api.ts") | Yes |
| C16 | Jobs and projects | `server/src/jobs/featureJobs.ts` (M), `server/src/jobs/featureStore.ts` (M), `server/src/jobs/featureStoppedWords.test.ts` (A) | Yes |
| NEW-review-bench | Review-model benchmark script (unplanned) | `server/scripts/review-bench.test.ts` (M) | No |

Not observed: C2 (no file under `mobile/src/api/` is in the change set; it is called by C1, and the methods it exposes are pre-existing).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Calls to the server client: `getFeature` and `listJobs` | `mobile/src/app/job/[id].tsx`: `client.getFeature(featureId)` and `client.listJobs()` in the earlier-try effect; `mobile/src/app/feature/[id].tsx`: `return client.listJobs();` inside `createJobPoller` load |
| C1 | C4 | Type-only import of wire shapes (`FeatureView`, `JobView`) from `shared/api.ts` | `mobile/src/app/feature/[id].tsx` and `mobile/src/app/job/[id].tsx`: `import type { ... } from "@shared/api"`; `mobile/src/ui/featurePlan.ts`: `import type { FeatureView, JobView } from "@shared/api"` |
| C16 | C4 | Type-only import of wire type `FeatureCheckRun` from `shared/api.ts`; `shared/api.ts` gains `stopped_reason` on the feature `jobs` entry | `server/src/jobs/featureJobs.ts` line 7 and `server/src/jobs/featureStore.ts` line 8: `import type { FeatureCheckRun } from "@shared/api"` |
| C4 (tests) | C16 | Test imports of the feature store and project creation | `server/src/http/featureTriesStoppedReason.test.ts` and `server/src/http/featureApprovedNoStoppedReason.test.ts`: `import { FeatureStore } from "../jobs/featureStore"`, `import { createProject } from "../jobs/createProject"` |
| C4 (tests) | C5 (context) | Test import of model manager | Same two files: `import { ModelManager } from "../models/manager"` |
| C4 (tests) | C6 (context) | Test import of generation manager | Same two files: `import { GenerationManager } from "../generations/manager"` |
| C4 (tests) | C7 (context) | Test import of Ollama client | Same two files: `import { OllamaClient } from "../ollama/client"` |

Within-component imports (for example `featureJobs.ts` importing `./featureStore`, `./worktree`, `./scenarios`; `featurePlan.ts` importing `@/ui/jobsScreen`) are not drawn as edges. `server/src/jobs/featureStoppedWords.test.ts` imports `stoppedWords` from `./featureJobs`, which is intra-C16.

No edge was drawn for `NEW-review-bench`: the changed file's diff is a three-line expectation edit, and no crossing into another component is shown in the change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`, `??`). A report document under `reports/`; not a system responsibility of any agreed or new component. |
| `reports/Model roles and upgrade options.md` | Untracked. A report document under `reports/`; not a system responsibility of any component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked. Research note; not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked. Research note; not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked. Research note; not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked. Research note; not system code. |

Excluded from the change set as the harness record: `.harness/milestones.md` and `.harness/state.json` (modified, uncommitted).

## Claim vs Observation

- C2 is claimed in the milestone's Architecture field but no file under `mobile/src/api/` is in the change set. The milestone's phone-side changes are in C1 files, which call C2's existing methods.
- C4 is claimed. In the change set, C4 appears as nine test files under `server/src/http/` and the wire-shape file `shared/api.ts`. No non-test source file under `server/src/http/` changed.
- `NEW-review-bench` (`server/scripts/review-bench.test.ts`) is observed and is not claimed. The architecture places scripts under `server/scripts/` only in C9's role (D-M34-1, timing-study script); this file was not attributed to C9 because its responsibility is review-model benchmarking, not Mac ops tooling.
- Untracked files under `reports/` and `research_notes/` (six files) were present at record time and are listed under Unmapped.
