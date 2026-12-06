# As Built — M51zm

Baseline: f91bc247641c723bda4e7205c763093565eb8b13
Change source: git diff f91bc247641c723bda4e7205c763093565eb8b13 HEAD (branch m51zm-live-run-tooling; `git status --porcelain` clean)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C16["C16 — Jobs and projects"]
  NEW1["NEW-evidence-tooling (unplanned as a C-id)"]
  NEW1 -->|"HTTP /v1/jobs/... routes (driver)"| C4
  NEW1 -->|"reads job record fields library_step_requests, frozen_checks"| C16
  C16 -->|"imports OllamaChatRequest type; sends chat requests"| C7
```

Note: the test `server/src/http/jobsModelCallRequest.test.ts` (attributed to C16) also imports `createServer` from C4 and `createProject` from C16; `server/scripts/m51-live-jobs.test.ts` imports `createServer` from C4. These are drawn as edges in the table below and omitted from the diagram to keep it at component level.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobModel.ts`, `server/src/jobs/jobStore.ts`, `server/src/jobs/jobs.ts`, `server/src/http/jobsModelCallRequest.test.ts` | Yes (Architecture field: "C16 (jobs and projects, D-M36-1)") |
| NEW-evidence-tooling | M51 evidence tooling: live-run driver and branch-check script | `server/scripts/m51-live-jobs.ts`, `server/scripts/m51-live-jobs.test.ts`, `server/scripts/m51-branch-checks.sh`, `server/scripts/m51-branch-checks.test.ts` | Named in claim text ("evidence tooling under server/scripts"), no C-id |
| C4 (context) | Server HTTP layer | not changed in this milestone; reached by NEW-evidence-tooling and by the two tests | Not in claim |
| C7 (context) | Ollama client | not changed in this milestone; type import from `server/src/jobs/jobs.ts` | Not in claim |

Provisional description of NEW-evidence-tooling: scripts under `server/scripts/` that drive the live M51 job specs through the server API one job at a time, and check a job branch's commits against the frozen-check rules (including the FR84 allowed-replacement rule added here).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-evidence-tooling (`m51-live-jobs.ts`) | C4 | HTTP calls: `GET/POST /v1/projects`, `POST /v1/jobs`, `GET /v1/jobs/{id}`, `.../answers`, `.../approve`, `.../reject`, `.../package/{decision}`, `.../library-step/{decision}` (new in M51zm), `.../task-question` | `server/scripts/m51-live-jobs.ts` lines 189–274 (`api.call(...)`); route list in file header lines 7–12 |
| NEW-evidence-tooling (`m51-live-jobs.test.ts`) | C4 | In-process server and HTTP to `127.0.0.1` | `server/scripts/m51-live-jobs.test.ts:5` `import { createServer, setValidToken, type OllamaStateClient } from "../src/http/server"`; line 40 `baseUrl` |
| NEW-evidence-tooling (`m51-live-jobs.test.ts`) | NEW-evidence-tooling (self) | imports its own driver module | `server/scripts/m51-live-jobs.test.ts:6` (`./m51-live-jobs`); not drawn (internal) |
| NEW-evidence-tooling (`m51-branch-checks.sh`) | C16 (job record data) | Reads a job record JSON file (`<results dir>/records/<job>.json`) and its `library_step_requests` (entries with `decision.kind`, `where`, `n`) and `frozen_checks.files` sha256 values | `server/scripts/m51-branch-checks.sh:11, 45` (RECORDS path); `allowed_request()` python reader; field names as written in `server/src/jobs/jobs.ts:452` (`library_step_requests: []`) and `jobs.ts:1189`. The code that writes the records/ file is not in this diff. |
| C16 (`jobsModelCallRequest.test.ts`) | C4 | Imports the server factory and runs it in-process | `server/src/http/jobsModelCallRequest.test.ts:4` `import { createServer, setValidToken, type OllamaStateClient } from "./server"` |
| C16 (`jobsModelCallRequest.test.ts`) | C16 | Imports project creation from the same component | `server/src/http/jobsModelCallRequest.test.ts:6` `import { createProject } from "../jobs/createProject"` (internal, not drawn) |
| C16 (`jobs.ts`) | C7 (context) | Type import of Ollama request/response shapes; chat requests sent via `replyChunks` | `server/src/jobs/jobs.ts:11` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`; `jobs.ts` `chat()` and `replyChunks` call sites (lines ~2791, ~2843). Edge pre-existed; this milestone adds `structuredClone(request)` at those two call sites. |

Edges considered and not drawn: `m51-branch-checks.test.ts` imports only Node built-ins (`bun:test`, `node:crypto`, `node:fs`, `node:os`, `node:path`); no component edge is visible in its imports.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | Every changed file was attributed. |

## Claim vs Observation

- Claimed "C16 (jobs and projects, D-M36-1)": the diff contains files in `server/src/jobs/` that change job records and model-call logging. Observed as C16.
- Claimed "evidence tooling under server/scripts": the diff contains that tooling. It has no agreed component id in `## Components`, so it is recorded here as NEW-evidence-tooling.
- Architecture file observation: `## Components` in `.harness/architecture.md` lists C1 through C15 as `### C<n>` headings. C16 is defined only inside decision D-M36-1 (`.harness/architecture.md` line 668), not as a `### C16` entry in `## Components`.
- The milestone's Architecture field names C16 "(jobs and projects, D-M36-1)". The diff does not contain a projects-registry or starter-kit file (`server/src/jobs/createProject` is imported by a test but not in this diff); observed C16 files are limited to the job model, job store, job service and one HTTP-directory test.
- Context components C4 and C7 were reached by the milestone's code but are not in the claim; they are recorded as context only.
