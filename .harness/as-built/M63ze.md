# As Built — M63ze

Baseline: f3bff460230494aa1dd2f33749cafaf9db3ef75b
Change source: git diff f3bff460230494aa1dd2f33749cafaf9db3ef75b 70dec38b (branch m63ze-checks-sent-back-once, HEAD 70dec38b). `git status --porcelain` shows no uncommitted tracked changes; three untracked entries are listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C7["C7 — Ollama client (context)"]
  C1 -->|"reads job view field untestable_note (wire type in shared/api.ts), via the existing C2 client (not changed)"| C4
  C4 -->|"registers onFeatureChecksRewritten listener; listener calls replaceFeatureChecksOfJob"| C16
  C16 -->|"proposer chat request with format schema, on the untestable send-back re-proposal (context)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | 4: `mobile/src/app/job/[id].tsx`, `mobile/src/ui/jobsScreen.ts`, `mobile/src/ui/jobsScreen.test.ts`, `mobile/src/app-routing/untestableNote.structure.test.ts` (added) | Yes |
| C4 | Server HTTP layer | 2: `server/src/http/featureRoutes.ts`, `shared/api.ts` (wire shapes; architecture places them in `shared/api.ts` without a component id) | Yes |
| C16 | Jobs and projects | 13: `server/src/jobs/jobs.ts`, `server/src/jobs/jobStore.ts`, `server/src/jobs/featureJobs.ts`, and 10 server tests in `server/src/http/` (`jobsUntestableSendBack.test.ts` and `featureChecksRewritten.test.ts` added; `jobsMislabelSendBack`, `jobsRedGate`, `jobsRedGatePython`, `jobsStepDefinitionReview`, `jobsStepFileChecks`, `jobsStepParameterReplay01`, `jobsStuckExits`, `jobsStuckReason` modified) | Yes, by id, but not in the `## Components` section of `architecture.md`: its location appears only in decision D-M36-1 (`server/src/jobs/`) |

No file in the change set constitutes a responsibility outside the claimed components, so no `NEW-` component was drawn.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Route file registers a callback on the job service, and the callback calls into the feature job module | `server/src/http/featureRoutes.ts`: `import { ... replaceFeatureChecksOfJob ... } from "../jobs/featureJobs"` (line 13); `jobService.onFeatureChecksRewritten((job, checks) => { if (job.feature) replaceFeatureChecksOfJob(store, ...) })` (about lines 136-139). The registration method is defined in `server/src/jobs/jobs.ts` (`onFeatureChecksRewritten`), and the job service calls the registered listener from `approve` (`featureChecksRewrittenListener(job, structuredClone(rewritten))`). |
| C1 | C4 | The job view's per-proposal `untestable_note` field (wire type) read by the job screen, fetched through the existing C2 client, which this milestone did not change | `mobile/src/app/job/[id].tsx`: `import type { JobView } from "@shared/api"` and `import { createAPIClient } from "@/api/expoFetchClient"` (existing lines); `mobile/src/ui/jobsScreen.ts`: `openProposal(job)?.untestable_note`; `shared/api.ts`: `JobProposalView.untestable_note?: { note; reasons }`. The HTTP hop is the pre-existing C2 path, not a new call in this diff. |
| C16 | C7 | The untestable send-back re-proposal goes through the existing proposer model call (context; pre-existing edge, call site changed) | `server/src/jobs/jobs.ts`: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"` (line 10, unchanged); `sendBackUntestable` ends with `this.enqueue(job.id, () => this.proposeScenarios(job.id))`; the request built in the proposer path gets `format: ... && !untestable ? proposalSchema(...) : proposalSchema(library)`. |

Internal edges within a component (for example `jobs.ts` calling `featureJobs.ts` functions, or `job/[id].tsx` importing `untestableNote` from `jobsScreen.ts`) are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked at repository root; not in the committed range `f3bff460..70dec38b`; the name does not match any M63ze responsibility; contents not read. |
| `reports/Model roles and upgrade options.md` | Untracked at repository root; not in the committed range; the name does not match any M63ze responsibility; contents not read. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (contains `claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md`); not in the committed range; the names do not match any M63ze responsibility; contents not read. |

## Claim vs Observation

- C2 (App server client) is claimed in the milestone's Architecture field but no file under `mobile/src/api/` is in the change set.
- C7 (Ollama client) is claimed in the milestone's Architecture field but no file under `server/src/ollama/` is in the change set. The send-back reaches C7 only through the existing proposer call path (see the C16 to C7 edge, context).
- Observed but not in the agreed `## Components` section: C16 (see Components Observed). Its only definition in `architecture.md` is decision D-M36-1.
- Observed and claimed with no mismatch: C1, C4, C16.
