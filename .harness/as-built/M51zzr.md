# As Built — M51zzr

Baseline: 248788032b97de940ee9c74367a67d05f93ed8e4
Change source: git diff 248788032b97de940ee9c74367a67d05f93ed8e4 HEAD (branch m51zzr-step-guidance-trim-values, HEAD baaf0bd), plus `git status --porcelain`. `.harness/` excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context, test-only edge)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"type import OllamaChatRequest (stepDefinitions.ts:10)"| C7
  C16 -->|"test imports createServer (test files)"| C4
  C16 -->|"test imports OllamaClient (jobsThinkingOff.test.ts:7)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/stepDefinitions.ts` (M), `server/src/jobs/trimOutput.ts` (M), `server/src/jobs/trimOutput.test.ts` (M), `server/src/http/jobsStepGuidance.test.ts` (A), `server/src/http/jobsTrimValues.test.ts` (A), `server/src/http/jobsModelReplies.test.ts` (M), `server/src/http/jobsRedGate.test.ts` (M), `server/src/http/jobsRedGatePython.test.ts` (M), `server/src/http/jobsThinkingOff.test.ts` (M), `server/scripts/m51-live-jobs.test.ts` (M) | Yes (`C16 (jobs and projects, D-M36-1)`) |

No `NEW-*` component was observed. Context only (not in the change set as a changed component): C4 and C7, reached through test imports and one type import.

Note on location: the test files `server/src/http/jobs*.test.ts` sit under C4's directory but exercise C16 behaviour (they call `createProject` from `../jobs/createProject` and drive jobs through `createServer`). They are attributed to C16 on that basis.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Type-only import of the chat request shape (production file, pre-existing line in a changed file; not changed in this milestone) | `server/src/jobs/stepDefinitions.ts:10` `import type { OllamaChatRequest } from "../ollama/client";` |
| C16 (tests) | C4 | Test harness builds the server via `createServer` and drives job routes | `server/src/http/jobsStepGuidance.test.ts:5`, `jobsTrimValues.test.ts:5`, `server/scripts/m51-live-jobs.test.ts:5` (`import { createServer, setValidToken ... } from "../src/http/server"`) |
| C16 (tests) | C7 | Test imports the Ollama client class | `server/src/http/jobsThinkingOff.test.ts:7` `import { OllamaClient } from "../ollama/client";` |

Intra-component edges (not drawn): `trimOutput.ts` is imported by C16 files `server/src/jobs/stepFileChecks.ts:11`, `taskChecks.ts:16`, `workerActions.ts:12`, `taskFailFirst.ts:15`, `packageInstall.ts:13`, `jobs.ts:32`; `stepDefinitions.ts` is imported by `jobs.ts:25`. Neither import line is in this milestone's diff.

No edge to C4 or C7 is drawn from production code of this milestone's change set beyond the type import above. The changed production code (`trimOutput.ts`, `stepDefinitions.ts`) changes what text is produced for the worker model, but the call to the model is not in the change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/Model roles and upgrade options.md` | Untracked (`git status --porcelain`), outside the committed change range `baseline..HEAD`. A research report on model choice; no agreed component's responsibility, and not code in the system. |
| `research_notes/Model roles and upgrade options/` (directory: `claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md`) | Untracked (`git status --porcelain`), outside the committed change range. Research notes; no agreed component's responsibility. Contents not inspected beyond the first report's header. |

Untracked `.harness/evidence/M51zzi/try*/.watch-seen.json` files were excluded as `.harness/` content.

## Claim vs Observation

- Claimed `C16 (jobs and projects, D-M36-1)`: the diff contains it (10 committed files under `server/src/jobs/` and job-route tests). No mismatch.
- Observed C4 and C7 are not claimed by this milestone's Architecture field. They appear here only as context from test imports and one type import, not as changed components. Not a claim mismatch; recorded for the reviewer.
- Two untracked research paths outside `.harness/` are present in `git status --porcelain` and are not committed to the milestone. Recorded under Unmapped Files.
