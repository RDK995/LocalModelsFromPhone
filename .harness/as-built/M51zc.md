# As Built — M51zc

Baseline: e4c038a4f3b8b4a08fcdb2d8cd88bd52e1e7ac0d
Change source: git diff e4c038a4f3b8b4a08fcdb2d8cd88bd52e1e7ac0d HEAD (branch m51zc-uv-run-bare-python-tool; 5 files, +234 / -5, excluding `.harness/`)

Uncommitted state at record time: `git status --porcelain` shows only `?? .harness/evidence/M51zc-review.log` (under `.harness/`, excluded). No uncommitted source changes.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (pre-existing, context)"]
  UV["uv (external binary, not an architecture component)"]
  C16 -->|"test imports createServer / setValidToken and calls /v1/jobs routes"| C4
  C16 -->|"spawns argv `uv run <words>` via Bun.spawn; test checks Bun.which('uv')"| UV
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/taskChecks.ts` (M), `server/src/jobs/taskChecks.test.ts` (M), `server/src/jobs/taskFailFirst.ts` (M), `server/src/jobs/taskFailFirst.test.ts` (M), `server/src/http/jobsUnitCommandUvRun.test.ts` (A) | Yes — claimed as "C16 (jobs and projects, D-M36-1)" |
| C4 | Server HTTP layer (context only, pre-existing, not changed) | none changed; crossed by `jobsUnitCommandUvRun.test.ts` | Not claimed for M51zc |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`jobsUnitCommandUvRun.test.ts`) | C4 (`server/src/http/server.ts`) | In-process server: `createServer`, `setValidToken`, `OllamaStateClient` imported; HTTP `fetch` to `/v1/jobs`, `/v1/jobs/{id}`, `/v1/jobs/{id}/approve` | `server/src/http/jobsUnitCommandUvRun.test.ts` line 5 (import), lines 50-51 (fetch helpers), line 122 (`POST /v1/jobs`), line 126 (`/approve`) |
| C16 (`taskChecks.ts`, `taskFailFirst.ts`) | external `uv` binary | Argv `["uv", "run", ...words]` produced by `unitTestArgv` and executed by the existing `run()` spawner | `server/src/jobs/taskChecks.ts` line 55 (`return usesUvRun && BARE_PYTHON_TOOLS.has(argv[0]) ? ["uv", "run", ...argv] : argv`); line 161 (`Bun.spawn(argv, ...)` in `run`, unchanged); `server/src/jobs/taskFailFirst.ts` line 86 (`unitTestArgv(...)` replaces the old split) |

Intra-component imports (not boundary crossings, recorded for completeness): `taskChecks.ts` imports `./allowList` (`LANGUAGE_TOOLS`), `./projects`, `./redGate`, `./taskPlan`, `./trimOutput`, `./workerActions`; `taskFailFirst.ts` imports `./taskChecks` (`unitTestArgv`, `run`, `CHECK_TIMEOUT_MS`, `REFUSED_EXIT_STATUS`), `./taskGuards`, `./trimOutput`, `./workerActions`. `jobsUnitCommandUvRun.test.ts` imports `../jobs/createProject` (C16).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All five changed files were attributed to C16. |

Note on attribution: `server/src/http/jobsUnitCommandUvRun.test.ts` sits under the C4 Location path, but its content tests the C16 job run (`uv run` for a bare Python tool) and reaches C4 only as the transport. It is attributed to C16 on that basis; no source file under `server/src/http/` was changed.

## Claim vs Observation

No mismatch.

Claimed `C16` is present in the diff (all five files). Observed `C16` was claimed. `C4` appears only as context (crossed by a test; no C4 file changed) and was not claimed for this milestone. No `NEW-*` component was observed. `allowList.ts` (the allow-list named in the change's own comments) is not in the diff.
