# As Built — M63zzzzzzza

Baseline: 24c44e2f0be1a58e5f2bde033000f043fe29ce8d
Change source: git diff 24c44e2f0be1a58e5f2bde033000f043fe29ce8d HEAD (16 committed files, excluding `.harness/`), plus `git status --porcelain` (136 untracked paths outside `.harness/`; no tracked file with uncommitted edits outside `.harness/`).

Change set: 152 files = 16 committed + 136 untracked. Attributed: 17 of 152. Unmapped: 135 of 152.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C4["C4 — Server HTTP layer"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16["C16 — Jobs and projects (defined in D-M36-1)"]
  NEWSHARED["NEW-shared-wire-types (unplanned)"]
  NEWE2E["NEW-e2e-runner-tests (unplanned, uncommitted)"]
  C1 -->|"imports APIClient, ServerError from @/api/client"| C2
  C1 -->|"imports job wire types from @shared/api"| NEWSHARED
  C4 -->|"imports ../jobs/* (featureJobs, jobs, jobQueue, featureStore); calls jobService.stopGettingReady"| C16
  C4 -->|"imports wire types from @shared/api"| NEWSHARED
  C16 -->|"imports wire types from @shared/api"| NEWSHARED
  C16 -->|"type import OllamaChatClient from generations/manager"| C6
  C16 -->|"type import OllamaChatRequest/Response from ollama/client"| C7
  C4 -->|"test imports GenerationManager"| C6
  C4 -->|"test imports ModelManager"| C5
  C4 -->|"test imports OllamaClient"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/ui/jobsScreen.ts` (M, +1 line: `getting_ready: "Getting ready"` label) | Yes |
| C4 | Server HTTP layer | `server/src/http/featureRoutes.ts` (M); `server/src/http/featureGettingReady.test.ts` (A); `server/src/http/featureGettingReadyStop.test.ts` (A); `server/src/http/featureReplan.test.ts` (M); `server/src/http/featureRetrySkip.test.ts` (M); `server/src/http/featureTriesStoppedReason.test.ts` (M) | Yes |
| C16 | Jobs and projects (`server/src/jobs/`; agreed in D-M36-1, which is not an entry under `## Components`) | `server/src/jobs/featureJobs.ts` (M); `server/src/jobs/featureRewrite.ts` (M); `server/src/jobs/gettingReadyState.test.ts` (A); `server/src/jobs/jobActions.ts` (M); `server/src/jobs/jobQueue.ts` (M); `server/src/jobs/jobQueueNeverStarted.test.ts` (A); `server/src/jobs/jobStore.ts` (M); `server/src/jobs/jobs.ts` (M) | Yes |
| NEW-shared-wire-types | Shared wire-type declarations (architecture says wire shapes live in `shared/api.ts`; no agreed component holds that file) | `shared/api.ts` (M: job state union gains `"getting_ready"`; FR65 comment reworded) | No |
| NEW-e2e-runner-tests | Test of the e2e runner's package-request answering (M63zx); outside this milestone's commits, uncommitted | `server/scripts/e2e-runner-package.test.ts` (untracked, 11519 bytes) | No |

Context components (pre-existing, crossed into by this milestone's code, not changed by it): C2, C5, C6, C7.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Type and value imports of `APIClient` and `ServerError` | `mobile/src/ui/jobsScreen.ts` lines 18-19: `import type { APIClient } from "@/api/client";`, `import { ServerError } from "@/api/client";` |
| C1 | NEW-shared-wire-types | Type import of job wire types | `mobile/src/ui/jobsScreen.ts` lines 8-17: `import type {...} from "@shared/api";` |
| C4 | C16 | Route module imports job and feature modules; route dependency calls `stopGettingReady` on the job service | `server/src/http/featureRoutes.ts` lines 7-21 (imports from `../jobs/featureStore`, `featureJobs`, `jobs`, `jobQueue`, `featureRewrite` and others); added line `stopGettingReadyJob: (id, reason) => jobService!.stopGettingReady(id, reason),` |
| C4 | NEW-shared-wire-types | Type import of wire types | `server/src/http/featureRoutes.ts` line 25: `import type {...} from "@shared/api";` |
| C16 | NEW-shared-wire-types | Type import of wire types | `server/src/jobs/featureJobs.ts` line 7: `import type { FeatureCheckRun } from "@shared/api";` |
| C16 | C6 | Type-only import of the chat client interface; no runtime call to C6 is cited in the diff | `server/src/jobs/jobs.ts` line 13: `import type { OllamaChatClient } from "../generations/manager";`; also `server/src/jobs/gettingReadyState.test.ts` line 6 |
| C16 | C7 | Type-only import of Ollama request and response types; no runtime call to C7 is cited in the diff | `server/src/jobs/jobs.ts` line 14: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C4 (tests) | C6 | Test imports and constructs the generation manager | `server/src/http/featureGettingReady.test.ts` line 9; `server/src/http/featureGettingReadyStop.test.ts` line 9 |
| C4 (tests) | C5 | Test imports and constructs the model manager | `server/src/http/featureGettingReady.test.ts` line 10; `server/src/http/featureGettingReadyStop.test.ts` line 10 |
| C4 (tests) | C7 | Test imports and constructs the Ollama client | `server/src/http/featureGettingReady.test.ts` line 11; `server/src/http/featureGettingReadyStop.test.ts` line 11 |

Not drawn: `server/src/jobs/featureJobs.ts` and related files shell out to git through `worktree.ts` (`git` CLI, not an agreed component). `server/scripts/e2e-runner-package.test.ts` imports `./e2e-runner` (`server/scripts/e2e-runner.ts`), which is not in the change set and is not an agreed component; it is recorded here as a non-component edge only.

Edges observed at component level: 10.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. No responsibility can be read from it. The name is close to `workerTurn`, but nothing in the file establishes that. Outside this milestone's commits per the caller. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png`, `research_notes/Model roles and upgrade options/` (7 paths) | Untracked report and research material. Not a component's code. Not in the milestone's commits. |
| `server/fixtures/plan-replies/replies/*` (74 untracked files, timestamps 2026-11-11 to 2026-11-21) | Untracked recorded planning replies, not a component's code. Not in the milestone's commits. |
| `server/fixtures/red-tests/tests/*` (53 untracked files, timestamps 2026-11-11 to 2026-11-21) | Untracked recorded red-test fixtures, not a component's code. Not in the milestone's commits. |

## Claim vs Observation

- Claimed C4, C16 and C1 are all present in the diff (see Components Observed).
- Observed but not claimed: NEW-shared-wire-types (`shared/api.ts`, committed) and NEW-e2e-runner-tests (`server/scripts/e2e-runner-package.test.ts`, untracked, outside the commits per the caller).
- Unmapped and uncommitted: `server/src/jobs/orkerTurn.ts` (0 bytes, untracked).
- C16 has no `### C16` entry under `## Components` in `.harness/architecture.md`. Its definition appears only in the D-M36-1 change record. Attributed to C16 here on the basis of its `server/src/jobs/` location and responsibility, as that record describes.
- Untracked fixture and report paths (134 entries, see Unmapped Files) are in the change set under the rule that uncommitted work belongs to it, and are not attributed to any component.
