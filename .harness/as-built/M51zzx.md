# As Built — M51zzx

Baseline: fd6dd284f1185c2cd0905a6f742dffd551836f8c
Change source: git diff fd6dd284f1185c2cd0905a6f742dffd551836f8c HEAD (branch m51zzx-driver-sends-back-flagged), plus `git status --porcelain` for uncommitted work

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (live-run driver server/scripts/m51-live-jobs.ts)"]
  C4["C4 — Server HTTP layer (context)"]
  C9 -->|"HTTP fetch to 127.0.0.1:7789: GET/POST /v1/projects, POST /v1/jobs, GET /v1/jobs/{id}, /answers, /approve, /reject (note), /package/{decision}, /library-step/{decision}, /task-question"| C4
  C9 -->|"test imports createServer (in-process C4 for m51-live-jobs.test.ts)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (live-run driver in `server/scripts/`) | `server/scripts/m51-live-jobs.ts` (modified), `server/scripts/m51-live-jobs.test.ts` (modified) | Not by id. The claim names "live-run tooling server/scripts", which is this location; the architecture places `server/scripts/` live-run scripts under C9 (architecture.md, D around line 653: timing-study in the C9 role, following the `ac29-live-run.ts` precedent). |

C4 appears only as context: it is the boundary the driver crosses into. No C4 file is in this milestone's change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (m51-live-jobs.ts) | C4 (HTTP, 127.0.0.1:7789) | HTTP requests to `/v1/projects`, `/v1/jobs`, `/v1/jobs/{id}`, `/answers`, `/approve`, `/reject` (new in M51zzx: sends back a flagged proposal with `note` built from `review_objection.reasons`), `/package/{decision}`, `/library-step/{decision}`, `/task-question` | `server/scripts/m51-live-jobs.ts` line 186 `fetch(\`${this.base}${path}\`)`; default base `http://127.0.0.1:7789` at line 434; route strings at lines 207–299; new reject-with-objection branch in `runJob` (diff: `objectionNote`, `objectionSentBack`) |
| C9 test (m51-live-jobs.test.ts) | C4 (in-process) | `createServer`, `setValidToken` imported and used to boot the server in-process; also imports the driver module | `server/scripts/m51-live-jobs.test.ts` lines 5–6 and 365 |

Edges count: 2.

Not drawn: the route strings are served by `server/src/http/jobRoutes.ts` (C4 surface) and `server/src/jobs/` (C16, per architecture D-M36-1). Neither file is in this change set, and the driver does not import any C16 module, so no C9→C16 edge is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`), not in the branch commits. A report document, not system code; no agreed component's responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked (`git status --porcelain`), not in the branch commits. A report document, not system code; no agreed component's responsibility. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (`git status --porcelain`), not in the branch commits. Research notes, not system code; contents not inspected. |

## Claim vs Observation

- Claimed `C16` (jobs and projects, D-M36-1): no C16 files are in the change set. `server/src/jobs/` and `server/src/http/jobRoutes.ts` are not modified in M51zzx. No C16 observed.
- Observed C9 (live-run driver under `server/scripts/`): not claimed by id; the claim names only the location "live-run tooling server/scripts".
- Uncommitted untracked files (three entries above) are outside the claimed components and are listed as Unmapped.
