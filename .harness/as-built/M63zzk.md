# As Built — M63zzk

Baseline: dc4a0d7e0a256d0e94e08a3638e2ab1e17332c1c
Change source: git diff dc4a0d7e0a256d0e94e08a3638e2ab1e17332c1c HEAD (committed work, HEAD 5da22f54), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, not in change set)"]
  C9["C9 — Mac ops tooling"]
  C16 -->|"test-only: createServer and HTTP routes /v1/jobs, approve, reject"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M); `server/src/jobs/settledCommandScenarios.ts` (M); `server/src/jobs/settledCommandScenarios.test.ts` (M); `server/src/http/jobsPutInImpossibleStep.test.ts` (A); `server/src/http/jobsSettledMissingFile.test.ts` (A). The two `server/src/http/` tests sit in C4's Location directory but exercise C16's job lifecycle, so they are attributed to C16 by responsibility. | Yes |
| C9 | Mac ops tooling (test tooling in `server/scripts/`) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in any M63zzk commit; its header cites M63zx / FR144) | No |
| C4 | Server HTTP layer | None in the change set. Shown as context only: the C16 tests call its `createServer`. | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test-only: imports `createServer`, `setValidToken` and drives `POST /v1/jobs`, `POST /v1/jobs/{id}/reject`, `POST /v1/jobs/{id}/approve`, `GET /v1/jobs/{id}` over HTTP | `server/src/http/jobsPutInImpossibleStep.test.ts:5` (import from `./server`), lines 39–40 (`post`/`get` helpers), line 76 (`/v1/jobs`), line 94 (`/reject`); `server/src/http/jobsSettledMissingFile.test.ts:5` (import), lines 38–39, line 89 (`/approve`), line 96 (`/v1/jobs`) |

Edges considered and not drawn:
- `jobs.ts` imports `givenFilePaths` from `./settledCommandScenarios` (line 39 of the diff): both are C16, so internal.
- The two new HTTP tests import `createProject` from `../jobs/createProject`: C16 to C16, internal.
- Both new HTTP tests pass an object cast as `OllamaStateClient` (`jobsPutInImpossibleStep.test.ts:28`, `jobsSettledMissingFile.test.ts:27`). No C5 or C7 edge is drawn from this; the milestone's code does not call Ollama directly.
- `jobs.ts` uses `existsSync` on the worktree path (filesystem, not a component).
- `server/scripts/e2e-runner-package.test.ts` imports `./e2e-runner` (same folder, C9 internal) and defines its own stub server; no boundary crossing is visible in the changed file.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Markdown report outside `server/` and `mobile/`; no agreed component's responsibility; not a commit of this milestone. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report; same reason. |
| `research_notes/Model roles and upgrade options/` (untracked, 4 files) | Research notes directory; same reason. Not system code. |

## Claim vs Observation

- Claimed component C16: observed (five files in the committed change set; see Components Observed).
- C9 observed in the uncommitted change set (`server/scripts/e2e-runner-package.test.ts`, untracked, not committed in the M63zzk range) and not claimed.
