# As Built — M51zzzf

Baseline: e4fecb5d1959fd5b398244eeee45295b46013201
Change source: git diff e4fecb5d1959fd5b398244eeee45295b46013201 HEAD (branch m51zzzf-live-ai-words; commits 1515bad9, 75f348f1, b9ee184b, 71529320, 7fed183c). `git status --porcelain` also shows three untracked entries outside `.harness/` (see Unmapped Files).

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  C7["C7 — Ollama client (context, not touched)"]
  C4 -->|"GET /v1/jobs/{id}/live calls JobService.liveWords(id)"| C16
  C16 -->|"chatLogged / chat stream Ollama replies via replyChunks (pre-existing)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (modified), `server/src/http/jobsLiveRoute.test.ts` (added), `server/src/http/jobsStreamedReplies.test.ts` (added) | Yes (Architecture field: C4) |
| C16 | Jobs and projects (defined in architecture only by D-M36-1; not listed under `## Components`, which stops at C15) | `server/src/jobs/jobs.ts` (modified), `server/src/jobs/liveWords.ts` (added), `server/src/jobs/liveWords.test.ts` (added), `shared/api.ts` (modified; job wire shape `JobLiveWords`, see D-M49-1) | Yes (Architecture field: C16) |

Context only (not changed in this milestone, crossed into): C7 Ollama client (`server/src/ollama/`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | New route `GET /v1/jobs/{id}/live` calls `service.liveWords(params.id)` on the JobService | `server/src/http/jobRoutes.ts` line 5 (`import { JobError, JobService, ... } from "../jobs/jobs"`) and the added route handler (`service.liveWords(params.id)`); `server/src/jobs/jobs.ts` `liveWords(id)` method |
| C16 | C7 (context) | Job model calls (`chatLogged`, `chat`) stream from Ollama via `replyChunks`; this milestone adds live-word bookkeeping around those existing calls but does not change the Ollama boundary | `server/src/jobs/jobs.ts` line 10 (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`); call sites in `jobs.ts` now passing `{ jobId, step }` to `chatLogged`/`chat` |

Internal (not a component boundary, recorded for completeness): `jobs.ts` → `liveWords.ts` (`import { LiveWords, type LiveWordsView } from "./liveWords"`), in-memory only.

Shared contract: `server/src/http/jobRoutes.ts` imports the type `JobLiveWords` from `@shared/api`, which is defined in `shared/api.ts`. No phone-side file (C1/C2) changed in this milestone, so no C1/C2 edge is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked, `git status`) | Report document, not a component's code; present before this milestone's commits and not created by them. Not attributed. |
| `reports/Model roles and upgrade options.md` (untracked, `git status`) | Report document, not a component's code; not created by this milestone's commits. Not attributed. |
| `research_notes/Model roles and upgrade options/` (untracked directory, `git status`) | Research notes, not a component's code; contents not inspected. Not attributed. |

## Claim vs Observation

- Claimed `C4`: diff contains it (`jobRoutes.ts` route addition; two HTTP test files).
- Claimed `C16`: diff contains it (`jobs.ts`, `liveWords.ts`, `liveWords.test.ts`, `shared/api.ts`).
- Observed components not claimed: none.
- Observation about the architecture document, not a claim mismatch: `C16` is agreed only through deviation `D-M36-1` in `.harness/architecture.md`; the `## Components` section lists C1–C15 only, so `C16` has no `Location`/`Responsibility` entry there. Its files are attributed to C16 on the strength of D-M36-1's stated responsibility (`server/src/jobs/`).
- Untouched in this milestone: C1, C2 (no `mobile/` files in the diff). This record draws only what the diff contains.
