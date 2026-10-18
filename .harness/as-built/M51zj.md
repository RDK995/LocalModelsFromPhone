# As Built — M51zj

Baseline: be06a52221a81e02011f33f2315124c06db59a7b
Change source: git diff be06a52221a81e02011f33f2315124c06db59a7b 0e07e08 -- server (git status --porcelain clean; no uncommitted work)

## Diagram

```mermaid
flowchart TD
  T1["server/src/http/jobsProposalLibraryMatch.test.ts (test of C16 via C4)"]
  C4["C4 — Server HTTP layer (context)"]
  C16["C16 — Jobs and projects (D-M36-1)"]
  T1 -->|"createServer import; POST /v1/jobs, GET /v1/jobs/:id"| C4
  T1 -->|"createProject, NEW_STEP_MATCHES_LIBRARY imports"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1; location `server/src/jobs/`) | server/src/jobs/scenarios.ts (modified), server/src/jobs/stepDefinitions.ts (modified), server/src/jobs/scenarios.test.ts (modified), server/src/http/jobsProposalLibraryMatch.test.ts (added) | Yes (milestone Architecture field: C16) |

Note: `architecture.md` has no `### C16` heading under `## Components` (headings run C1 to C15); C16's definition is in `### D-M36-1` (line 668), which gives its location as `server/src/jobs/`. The HTTP test file is attributed to C16 because it exercises C16's proposal check through C4's routes; it is not a C4 change (no file under `server/src/http/` other than this test is in the diff).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| server/src/http/jobsProposalLibraryMatch.test.ts (C16 test) | C4 Server HTTP layer | Test imports `createServer`, starts the server and calls `POST /v1/jobs` and `GET /v1/jobs/${id}` | Import line 5 `from "./server"`; `post("/v1/jobs", ...)` and `get(\`/v1/jobs/${id}\`)` in the file |
| server/src/http/jobsProposalLibraryMatch.test.ts (C16 test) | C16 jobs/projects | Test calls `createProject` and imports `NEW_STEP_MATCHES_LIBRARY` | Import lines 6 `from "../jobs/createProject"` and 7 `from "../jobs/scenarios"` |

Intra-component imports (not boundary crossings, recorded for completeness): `server/src/jobs/stepDefinitions.ts` line 14 imports `patternRegex`, `patternUnmodelled` from `./scenarios`; `server/src/jobs/scenarios.test.ts` imports `NEW_STEP_MATCHES_LIBRARY` and `checkProposal` from `./scenarios`.

The fake Ollama client is injected through `createServer({ ollama: fakeOllama, ... })`; no real C7 call is made by the diff's tests, so no C7 edge is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All four changed files are under `server/src/jobs/` or are tests of it. |

## Claim vs Observation

- Milestone Architecture field lists C16; the diff contains C16 files. Claimed and observed; no mismatch.
- No unplanned (`NEW-*`) component was observed.
- Architecture document note (not a claim mismatch): C16 appears only as `D-M36-1`, not as a `### C16` entry under `## Components`.
