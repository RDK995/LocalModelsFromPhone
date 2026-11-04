# As Built — M63zf

Baseline: 75d4433a0539e9732d09d4781cad90de6b58c479
Change source: git diff 75d4433a0539e9732d09d4781cad90de6b58c479 HEAD (branch m63zf-provable-checks), plus `git status --porcelain` (untracked files listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (tests only in this milestone)"]
  C16["C16 — Jobs and projects"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"test imports createProject, FeatureStore, featureJobs, jobs (MAX_REVIEW_CALLS), provableCheckRule (PROVABLE_CHECK_RULE)"| C16
  C4 -->|"test imports OllamaClient from ../ollama/client (featureCheckReviewSendBack, provableCheckRule tests)"| C7
  C16 -->|"type import OllamaChatClient from ../generations/manager (pre-existing import line)"| C6
  C16 -->|"type import OllamaChatRequest, OllamaChatResponse from ../ollama/client (pre-existing import line)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | 4 test files in `server/src/http/`: `featureCheckReviewSendBack.test.ts` (A), `jobsReviewModel.test.ts` (M), `provableCheckRule.test.ts` (A), `scenarioReviewProvableRule.test.ts` (A). No production file under `server/src/http/` changed. | Yes |
| C16 | Jobs and projects | 4 files in `server/src/jobs/`: `provableCheckRule.ts` (A, the PROVABLE_CHECK_RULE constant, FR130), `jobs.ts` (M), `featurePlan.ts` (M), `jobStore.ts` (M) | Yes |
| C6 | Generation manager | none changed (context only, type import from `server/src/generations/manager.ts`) | Not in Architecture field (context) |
| C7 | Ollama client | none changed (context only, imported by C16 `jobs.ts` and by C4 tests) | Yes (claimed, not in change set) |

No `NEW-*` component was observed. The provable-check rule file sits inside C16's location and is attributed to C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test code calls the job/feature surface through `createServer` and imports C16 modules | `server/src/http/provableCheckRule.test.ts` line 7 `import { createProject } from "../jobs/createProject";`, line 8 `FeatureStore`, line 13 `PROVABLE_CHECK_RULE` from `../jobs/provableCheckRule`; `server/src/http/featureCheckReviewSendBack.test.ts` lines 7-9 (`../jobs/featureStore`, `../jobs/featureJobs`, `../jobs/createProject`); `server/src/http/jobsReviewModel.test.ts` line 10 `MAX_REVIEW_CALLS, MAX_STEP_DEFINITION_ATTEMPTS` from `../jobs/jobs`; `server/src/http/scenarioReviewProvableRule.test.ts` lines 6-7 |
| C4 (tests) | C7 | Test code constructs the real `OllamaClient` against the fake Ollama server | `server/src/http/featureCheckReviewSendBack.test.ts` line 12 `import { OllamaClient } from "../ollama/client";`; `server/src/http/provableCheckRule.test.ts` line 11 (same import) |
| C16 (`jobs.ts`) | C7 (context) | Type-only import of Ollama chat request/response shapes; pre-existing line, unchanged in this milestone | `server/src/jobs/jobs.ts` line 11 `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` (unchanged context line in the diff) |
| C16 (`jobs.ts`) | C6 (context) | Type-only import of `OllamaChatClient`; pre-existing line, unchanged in this milestone | `server/src/jobs/jobs.ts` line 10 `import type { OllamaChatClient } from "../generations/manager";` (unchanged context line in the diff) |

Intra-C16 imports added in this milestone (not boundary crossings, not drawn): `server/src/jobs/featurePlan.ts` imports `PROVABLE_CHECK_RULE` from `./provableCheckRule`; `server/src/jobs/jobs.ts` imports `PROVABLE_CHECK_RULE` from `./provableCheckRule`.

Not observed in the diff: any new call from C16 to C7 or from C16 to C6 at runtime. The milestone's additions in `jobs.ts` use the existing injected chat client (`OllamaChatClient` parameter) and the existing review path; no new route, URL or process was added.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`: `??`), outside the commit range; a document, not code of any component. Not part of this milestone's commits. |
| `reports/Model roles and upgrade options.md` | Untracked (`??`), outside the commit range; a document, not code of any component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (`??`), outside the commit range; research note, not code of any component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (`??`), outside the commit range; research note, not code of any component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (`??`), outside the commit range; research note, not code of any component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (`??`), outside the commit range; research note, not code of any component. |

`.harness/` is excluded throughout (including the untracked `.harness/evidence/M63zf-review.log`).

## Claim vs Observation

- C7 (Ollama client) is in the Architecture field, but no file under `server/src/ollama/` is in the change set. The only C7 contact is consumption: an unchanged type import in `jobs.ts` and a test import of `OllamaClient`. C7 was not observed as built in this milestone.
- C4 (Server HTTP layer) is in the Architecture field, but the change set holds only test files under `server/src/http/`. No production C4 file (routes, server, SSE writer) changed. C4 was observed as tests only.
- C16 is in the Architecture field and was observed (4 files).
- No component was observed that was not claimed.
