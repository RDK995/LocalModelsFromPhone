# As Built — M51zzw

Baseline: 015524c6676326be9b877850ad1d837aa8c8d9d3
Change source: git diff 015524c6676326be9b877850ad1d837aa8c8d9d3 HEAD (branch m51zzw-fuller-failure-output), plus `git status --porcelain` for uncommitted files outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C6["C6 — Generation manager (context, pre-existing)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"type import OllamaChatClient (jobs.ts)"| C6
  C16 -->|"type import OllamaChatRequest / OllamaChatResponse (jobs.ts)"| C7
  C16 -->|"test imports createServer, routes driven (jobsFullerFailureOutput.test.ts)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined in D-M36-1; not listed under `## Components` in architecture.md) | server/src/jobs/jobs.ts; server/src/jobs/packageInstall.ts; server/src/jobs/stepFileChecks.ts; server/src/jobs/taskChecks.ts; server/src/jobs/taskFailFirst.ts; server/src/jobs/trimOutput.ts; server/src/jobs/trimOutputFit.test.ts (new); server/src/jobs/workerActions.ts; server/src/http/jobsFullerFailureOutput.test.ts (new); server/src/http/jobsFailureScenarioLines.test.ts (modified) | Yes (Architecture field: "C16 (jobs and projects, D-M36-1)") |

Context only (pre-existing, not changed in this milestone, crossed by changed code):

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | server/src/http/server.ts (imported by the new test, not changed) | Yes (architecture.md `## Components`) |
| C6 | Generation manager | server/src/generations/manager.ts (type imported by jobs.ts, not changed) | Yes (architecture.md `## Components`) |
| C7 | Ollama client | server/src/ollama/client.ts (types imported by jobs.ts, not changed) | Yes (architecture.md `## Components`) |

No `NEW-<name>` component was observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type-only import of `OllamaChatClient` (job model reuses the chat client seam) | server/src/jobs/jobs.ts line 8: `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` | server/src/jobs/jobs.ts line 9: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 | C4 | New test drives the job routes through `createServer` and `setValidToken` (test-harness crossing; no production edge) | server/src/http/jobsFullerFailureOutput.test.ts line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Intra-component imports (C16 to C16, e.g. `taskFailFirst.ts` importing `./taskChecks`, `./trimOutput`, `./workerActions`; `taskChecks.ts` importing `./trimOutput`, `./redGate`) are not drawn as edges.

Change in this milestone: the import of `trimFailureOutput` was replaced by `failureOutputForModel` in jobs.ts, packageInstall.ts, stepFileChecks.ts, taskChecks.ts, taskFailFirst.ts and workerActions.ts (all within C16). The function is defined in server/src/jobs/trimOutput.ts (C16).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked (`git status --porcelain`), outside the committed diff. A markdown report, not a system responsibility; no agreed component or new component covers it. |
| reports/Model roles and upgrade options.md | Untracked (`git status --porcelain`). A markdown report, not a system responsibility. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked (`git status --porcelain`). Research note, not a system responsibility. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Untracked (`git status --porcelain`). Research note, not a system responsibility. |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Untracked (`git status --porcelain`). Research note, not a system responsibility. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Untracked (`git status --porcelain`). Research note, not a system responsibility. |

Also present in `git status --porcelain` and excluded per instructions: `.harness/evidence/M51zzw-review.log` (harness record).

## Claim vs Observation

- The Architecture field claims C16 (jobs and projects, D-M36-1). The diff contains files under `server/src/jobs/` whose headers name C16 (FR65-FR70 and FR79), so C16 is observed. Claimed: yes.
- C16 is not listed under `## Components` in `.harness/architecture.md` (the section ends at C15); its definition exists only in the `### D-M36-1` entry under `## Deviations`. This is a document-location fact, recorded without judgement.
- Six untracked files outside `.harness/` (two reports and four research notes) are present in the working tree at record time and are not in the committed diff. They are under Unmapped.
- No observed component was unclaimed. No claimed component was absent from the diff.
