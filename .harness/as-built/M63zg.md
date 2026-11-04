# As Built — M63zg

Baseline: 4bbf65edf9358410febd661f83e0c880df0d306d
Change source: git diff 4bbf65edf9358410febd661f83e0c880df0d306d HEAD (branch m63zg-retry-keeps-checks, HEAD 8bb062f9), plus `git status --porcelain` for uncommitted files

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"featureRoutes.ts imports retryFeatureJob, startFeatureJob, skipFeatureJob, carried-checks type, FeatureStore and others from jobs/"| C16
  C16 -->|"jobs.ts: type import OllamaChatClient (pre-existing, type-only)"| C6
  C16 -->|"jobs.ts: type import OllamaChatRequest / OllamaChatResponse (pre-existing, type-only)"| C7
  C4 -->|"test files only: featureRetryKeepsChecks*.test.ts and featureRetrySkip.test.ts construct ModelManager"| C5
  C4 -->|"test files only: construct GenerationManager"| C6
  C4 -->|"test files only: construct OllamaClient"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/featureRetryKeepsChecks.test.ts` (A), `server/src/http/featureRetryKeepsChecksMislabel.test.ts` (A), `server/src/http/featureRetrySkip.test.ts` (M), `server/src/http/featureRoutes.ts` (M) | Yes (Architecture field) |
| C16 | Jobs and projects (server/src/jobs/; defined by D-M36-1, not in `## Components`) | `server/src/jobs/featureJobs.ts` (M), `server/src/jobs/featureRewrite.ts` (M), `server/src/jobs/featureStore.ts` (M), `server/src/jobs/jobStore.ts` (M), `server/src/jobs/jobs.ts` (M) | Yes (Architecture field) |
| C5 | Model manager | none changed; context only (imported by C4 test files) | No (not in Architecture field) |
| C6 | Generation manager | none changed; context only (type import from C16 `jobs.ts`; constructed by C4 test files) | No (not in Architecture field) |
| C7 | Ollama client | none changed; context only (type import from C16 `jobs.ts`; constructed by C4 test files) | Yes (Architecture field), but no changed file constitutes it |

Note on C16: the architecture file's `## Components` section lists C1 to C15 only. C16 is defined in `### D-M36-1` under `## Deviations`, and its location is `server/src/jobs/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Retry, skip, start-job, carried-checks type, feature store and feature helper functions imported from jobs modules | `server/src/http/featureRoutes.ts` lines 7-17 (`import ... from "../jobs/featureStore"`, `"../jobs/featureJobs"`, `"../jobs/featureQuestions"`, `"../jobs/featurePlan"`, `"../jobs/worktree"`, `"../jobs/jobs"`, `"../jobs/featureRewrite"` and others); new `CarriedChecks` import on line 13 added by this milestone |
| C4 | C16 | `createJob` now passes `carried` to `jobService.create`; retry receives `getJob` callback into `jobService.get` | `server/src/http/featureRoutes.ts` diff: `jobService!.create(p, r, link, record, note, carried)` and `getJob: (id) => jobService?.get(id) ?? null` |
| C16 | C6 | Type-only import of `OllamaChatClient` (pre-existing; not changed by M63zg) | `server/src/jobs/jobs.ts` line 9: `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` (pre-existing; not changed by M63zg) | `server/src/jobs/jobs.ts` line 10: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C4 (tests) | C5 | Test harness constructs `ModelManager` (test-only wiring) | `server/src/http/featureRetryKeepsChecks.test.ts` line 10; same import in `featureRetryKeepsChecksMislabel.test.ts` line 10 and `featureRetrySkip.test.ts` line 10 |
| C4 (tests) | C6 | Test harness constructs `GenerationManager` (test-only wiring) | `server/src/http/featureRetryKeepsChecks.test.ts` line 9; same in the other two test files |
| C4 (tests) | C7 | Test harness constructs `OllamaClient` against a fake Ollama (test-only wiring) | `server/src/http/featureRetryKeepsChecks.test.ts` line 11, `OllamaClient` import, and line 12 `startFakeOllama` from `../../scripts/fake-ollama`; same in the other two test files |

No production edge from C16 to C7 or C6 is added by this milestone. The diff of `server/src` contains no added reference to `ollama/` or `generations/` outside the test files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report outside `server/` and `mobile/`. Not a system component; its content was not inspected. |
| `reports/Model roles and upgrade options.md` | Untracked report outside `server/` and `mobile/`. Not a system component; its content was not inspected. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Not a system component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Not a system component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Not a system component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Not a system component. |

The six untracked files above are uncommitted (`git status --porcelain`), so they are outside the commit rule. They are included in the file count and listed here as unattributed. No other uncommitted work appeared outside `.harness/`.

## Claim vs Observation

- Claimed component C7 (Ollama client) is not constituted by any file in this milestone's change set. The only C7 contact is the pre-existing type import in `jobs.ts` and test-only construction in the C4 test files.
- C16 is claimed and observed, but has no `### C16` entry in `## Components` of `architecture.md`. Its definition is in `### D-M36-1` under `## Deviations`.
