# As Built — M51zzl

Baseline: 9a8a07e
Change source: git diff 9a8a07e HEAD (branch m51zzl-driver-ends-try, HEAD 33ac9c8)

Uncommitted state at record time (`git status --porcelain`, excluding nothing): `?? .harness/evidence/M51zzi/try1/.watch-seen.json` only. It is under `.harness/` and is not part of the system, so it is not in the change set.

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-live-job-driver (unplanned)"]
  C4["C4 — Server HTTP layer (context)"]
  NEW1 -->|"HTTP /v1/projects, /v1/jobs, /v1/jobs/{id}/… on 127.0.0.1:7789"| C4
  NEW1 -.->|"test-only in-process import: createServer (m51-live-jobs.test.ts:5)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-live-job-driver | M51 live-job driver (Bun script that drives the running server's job API over HTTP, runs each spec, writes results.json/results.md/records, decides the try's exit) | `server/scripts/m51-live-jobs.ts`, `server/scripts/m51-live-jobs.test.ts` | No |

Attribution note: the architecture has no component for evidence/test tooling under `server/scripts/`. The driver does not implement any C16 responsibility (no project registry, kit copy, worktree, or job lifecycle logic lives in these files; the job state machine is only read via HTTP). It is recorded as a new provisional component, not as C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-live-job-driver | C4 | HTTP requests: `GET /v1/projects`, `POST /v1/projects`, `POST /v1/jobs`, `GET /v1/jobs/{id}`, `POST /v1/jobs/{id}/answers`, `/reject`, `/approve`, `/package/{decision}`, `/library-step/{decision}`, `/task-question` | `server/scripts/m51-live-jobs.ts:203, 212, 219, 233, 244, 252, 256, 264, 273, 288` (`api.call(...)`) and header comment lines 8–10 |
| NEW-live-job-driver | C4 | In-process import of `createServer` and `setValidToken` (test harness starts a real server on a temp dir) | `server/scripts/m51-live-jobs.test.ts:5` (`import { createServer, setValidToken, type OllamaStateClient } from "../src/http/server"`) |

No edge from the driver to C16, C7, or any other server module was found: the driver's only server-side imports are `node:*` built-ins. Routes reached over HTTP are served by C4 and handed to C16 (`server/src/jobs/`), but that hop is not in this milestone's code and is not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed `C16 (jobs and projects, D-M36-1)`: the change set contains no file under `server/src/jobs/` or any other C16 location. No C16 was observed in this milestone.
- Observed `NEW-live-job-driver`: not in the milestone's Architecture field, so it is an unclaimed component.
