# As Built — M63zzzzzq

Baseline: 2ce0ff11cddd6979e00ade3a3a2fbae1935b80a2
Change source: git diff 2ce0ff11cddd6979e00ade3a3a2fbae1935b80a2 HEAD (branch m63zzzzzq-partly-done-red, HEAD 2b91876c), plus `git status --porcelain -uall` for uncommitted files

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C7["C7 — Ollama client (context)"]
  C6["C6 — Generation manager (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"chat requests through the injected Ollama client (runtime)"| C7
  C16 -.->|"type-only import of OllamaChatClient"| C6
  C16 -->|"test-only: createServer and HTTP calls to /v1/jobs"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/redRules.ts` (M), `server/src/http/jobsRedAlreadyDone.test.ts` (M), `server/src/http/jobsRedPartlyDone.test.ts` (A) | Yes. Claimed as C16 in the task's Architecture field. C16 is defined in Decisions D-M36-1 (location `server/src/jobs/`), not in the `## Components` list, which stops at C15. |

No NEW-* component was observed. Every committed file is attributable to C16 by responsibility (the red-stage rules of the job lifecycle).

Note on the test files: both sit under `server/src/http/`, which is C4's Location. Their content tests the job service (red-stage outcomes for `task_already_done`, `red_partly_done`, `check_failed`), so they are attributed to C16. They import `createServer` from C4 (see Edges).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Runtime chat calls to the Ollama client, injected into `JobService` | `server/src/jobs/jobs.ts:6351` `this.ollama.chat(request)` and `:6365` `this.ollama.chat(request, signal)`; imports `OllamaChatRequest, OllamaChatResponse` from `../ollama/client` at `jobs.ts:10`. These call lines are pre-existing and not changed in this milestone's diff. |
| C16 | C6 | Type-only import (no runtime call) of `OllamaChatClient` | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 (tests) | C4 | Test-only: starts the server and sends HTTP requests to job routes | `server/src/http/jobsRedPartlyDone.test.ts:5` `import { createServer, setValidToken, ... } from "./server";` and `fetch` calls to `/v1/jobs`, `/v1/jobs/{id}/approve`. `server/src/http/jobsRedAlreadyDone.test.ts` uses the same harness. |

Edges inside C16 (`jobs.ts` importing `./redRules`, `./taskRedGreen`, `./taskChecks`, and so on) are not drawn; they are internal to the component.

## Unmapped Files

Uncommitted, untracked files found by `git status --porcelain -uall` (54 files, excluding `.harness/`). None is in the commit range `2ce0ff11..HEAD`. Their modification dates run from 2026-10-24 to 2026-11-14, all before the baseline commit (2026-11-15T07:09:37Z). None was attributed to M63zzzzzq.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (0 bytes, 2026-11-10) | Empty untracked file. Not part of the commit range and no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` (2026-11-07) | Untracked test for the e2e runner package step (the header cites M63zx / FR144). It predates this milestone and is not in its commits. |
| `server/fixtures/plan-replies/replies/*` (26 files, 2026-11-11 to 2026-11-14) | Recorded job-run model replies with job-id names. Fixture data from job runs, not from this milestone's commits. |
| `server/fixtures/red-tests/tests/*` (12 files, 2026-11-11 to 2026-11-14) | Recorded red-test files with job-id names. Fixture data from job runs, not from this milestone's commits. |
| `reports/*` and `research_notes/*` (14 files, including `reports/linkedin-graphic-src/` and the `linkedin-self-fixing-loop` media) | Documents and media unrelated to the job service. Not part of the milestone. |

## Claim vs Observation

No mismatch.

Note (not a mismatch): C16 appears in the `## Components` table of `architecture.md` only through Decisions D-M36-1 and later records (D-M53-1 and others). The Components list itself ends at C15. The as-built attribution uses the Decisions definition, since C16's Location is `server/src/jobs/` there.
