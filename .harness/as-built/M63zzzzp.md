# As Built — M63zzzzp

Baseline: b30595188beb70672cabd1fd6e1388342ffd3cdd
Change source: git diff b30595188beb70672cabd1fd6e1388342ffd3cdd HEAD (committed, 7 files) plus `git status --porcelain` (uncommitted, 36 entries outside `.harness/`; recorded below, not committed)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C7["C7 — Ollama client (context, test stub only)"]
  C16 -->|"test imports createServer and drives POST /v1/projects, POST /v1/jobs"| C4
  C16 -->|"test injects fake OllamaStateClient (no real model call)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | Committed (7): `server/src/jobs/redContent.ts` (M), `server/src/jobs/redMissingImport.ts` (M), `server/src/jobs/redTaskFileImport.ts` (A), `server/src/jobs/redTaskFileImport.test.ts` (A), `server/src/jobs/redTestShape.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/http/jobsRedTaskFileImport.test.ts` (A; job-API test, sits in the C4 folder but tests C16's red stage). Uncommitted (27): `server/fixtures/red-tests/tests/*.json` (11) and `server/fixtures/plan-replies/replies/*.json` (16) — replay fixtures for C16's red stage and planning. | Yes (Architecture field: C16) |
| C4 | Server HTTP layer | None changed. Appears only as the target of the job-API test's import of `createServer`. | No (context only) |
| C7 | Ollama client | None changed. Appears only as the fake injected by the job-API test. | No (context only) |

No `NEW-` component was observed. The new `redTaskFileImport.ts` is a red-stage responsibility inside C16's job lifecycle and is attributed to C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | In-process `createServer` and HTTP calls to job and project routes | `server/src/http/jobsRedTaskFileImport.test.ts` line 5 (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`), line 55 (`createServer({...})`), lines 60–61 (`fetch(url(path), ...)` for POST/GET), line 115 (`post("/v1/jobs", ...)`) |
| C16 (test) | C7 | Fake `OllamaStateClient` passed in place of the real Ollama client (test seam only) | `server/src/http/jobsRedTaskFileImport.test.ts` line 31 (`as unknown as OllamaStateClient`), line 55 (`ollama: fakeOllama`) |

Internal C16 imports (for example `redContent.ts` → `redTaskFileImport.ts`, `taskRedGreen.ts` → `redContent.ts`, `taskRedGreen.ts` → `workerActions`) stay inside C16 and are not drawn.

No cross-component edge was found in the non-test production files of this milestone.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document; not system code and not a C-responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document; not system code. |
| `reports/linkedin-graphic-src/` | Untracked directory of report artefacts; not system code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Untracked media artefacts; not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes; not system code. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test of the e2e runner (`./e2e-runner`). Architecture places `server/scripts/` under C9 for Mac tooling but never names the e2e runner, so attribution would be a guess. Not part of M63zzzzp's stated responsibility. |
| `server/src/jobs/orkerTurn.ts` | Untracked and zero bytes (`wc -c` = 0). Name does not match any responsibility and the content is empty. |

## Claim vs Observation

- Claimed C16 and observed C16 in the committed diff: no mismatch.
- The job-API test lives at `server/src/http/`, which is the C4 location in the architecture, not the C16 location `server/src/jobs/`. It is attributed to C16 by what it tests.
- Uncommitted at record time: 36 entries outside `.harness/`. These include 27 fixture files that the milestone's AC6 names as to-be-committed, plus the Unmapped entries above. The milestone's Baseline-to-HEAD range does not include them.
- Observed but not claimed: C4 and C7 appear only as test-side context in the edges above; no file of C4 or C7 is in the change set.
