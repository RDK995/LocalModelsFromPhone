# As Built — M63zl

Baseline: 1ff490f6d11e919b07f4df1ce85b8e8ba3aa542f
Change source: git diff 1ff490f6d11e919b07f4df1ce85b8e8ba3aa542f HEAD (excluding `.harness/`), plus `git status --porcelain` for uncommitted and untracked work

Claimed components (milestone ### Architecture field): C9 — Mac ops tooling

## Diagram

```mermaid
flowchart TD
  NR["NEW-e2e-runner (unplanned)"]
  ND["NEW-e2e-dry-run (unplanned)"]
  NL["NEW-e2e-round-log (unplanned)"]
  NS["NEW-e2e-stub-model (unplanned)"]
  C4["C4 — Server HTTP layer (context, pre-existing, not changed)"]
  SUT["Server under test at --base-url (unattributed)"]
  TS["server/scripts/test-server.ts (context, pre-existing, unattributed)"]
  FO["server/scripts/fake-ollama.ts (context, pre-existing, unattributed)"]
  NR -->|"GET /v1/jobs and /v1/features with bearer token to 127.0.0.1:7789"| C4
  NR -->|"POST and GET /v1/projects, /v1/features, /v1/jobs/{id} routes"| SUT
  ND -->|"imports featureFromFile, newRunId; spawns scripts/e2e-runner.ts"| NR
  ND -->|"imports appendRun, createRoundLog"| NL
  ND -->|"imports startStubModel"| NS
  ND -->|"imports start, stop, testServerPaths"| TS
  NS -->|"imports startFakeOllama; proxies /api/* to fake server"| FO
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-runner | E2E feature runner (drives one feature through the server's HTTP API, read-only busy check of the real server) | `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-runner-features.test.ts` (A) | No |
| NEW-e2e-dry-run | E2E dry-run harness (wires runner, stub model and test server for one dry run) | `server/scripts/e2e-dry-run.ts` (A), `server/scripts/e2e-dry-run.test.ts` (A) | No |
| NEW-e2e-round-log | E2E round log writer (creates and appends run entries to a log file) | `server/scripts/e2e-round-log.ts` (A), `server/scripts/e2e-round-log.test.ts` (A) | No |
| NEW-e2e-stub-model | E2E stub model front (Ollama-shaped HTTP front on 127.0.0.1 over a fake Ollama) | `server/scripts/e2e-stub-model.ts` (A) | No |

Context only, not changed by this milestone and not attributed to an agreed component by this record:
- C4 (Server HTTP layer, `server/src/http/`): reached by the runner's read-only GETs to 127.0.0.1:7789 (see Edges). No file under `server/src/` is in the change set.
- `server/scripts/test-server.ts` and `server/scripts/fake-ollama.ts`: present at the baseline, imported by the new files, not in the change set.

Observed-but-not-claimed: C9 (Mac ops tooling) is claimed but not observed; see Claim vs Observation.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-runner | C4 (context) | HTTP GET `/v1/jobs` and `/v1/features` with `Authorization: Bearer` to the owner's real server | `server/scripts/e2e-runner.ts` line 233 (`fetch(\`${real.baseUrl}${path}\`)`), lines 244-245 (`get("/v1/jobs")`, `get("/v1/features")`), header comment lines 10-11 (`--real-url`, default `http://127.0.0.1:7789` per the routine) |
| NEW-e2e-runner | Server under test (unattributed) | HTTP to `--base-url`: POST `/v1/projects`, POST `/v1/features`, GET `/v1/features/{id}`, POST `/v1/features/{id}/enough`, `/answers`, `/plan/approve`, GET and POST `/v1/jobs/{id}`, `/approve`, `/sign-off`, `/sign-off/approve` | `server/scripts/e2e-runner.ts` lines 290, 294, 303, 329, 333, 339, 362, 373, 377, 378 (`call(...)` helper, `fetch` at line 191) |
| NEW-e2e-dry-run | NEW-e2e-runner | Imports `featureFromFile`, `newRunId`; spawns `scripts/e2e-runner.ts` as a child process | `server/scripts/e2e-dry-run.ts` line 18 (import), line 47 (`spawn(process.execPath, ["scripts/e2e-runner.ts", ...])`) |
| NEW-e2e-dry-run | NEW-e2e-round-log | Imports `appendRun`, `createRoundLog` | `server/scripts/e2e-dry-run.ts` line 17 |
| NEW-e2e-dry-run | NEW-e2e-stub-model | Imports `startStubModel`, `FAKE_REVIEW_MODEL`, `STUB_JOB_MODEL` | `server/scripts/e2e-dry-run.ts` line 19 |
| NEW-e2e-dry-run | test-server.ts (context) | Imports `start`, `stop`, `testServerPaths` | `server/scripts/e2e-dry-run.ts` line 20 |
| NEW-e2e-stub-model | fake-ollama.ts (context) | Imports `startFakeOllama`; proxies any path to the fake server's URL | `server/scripts/e2e-stub-model.ts` line 10 (import), line 96 (`fetch(fake.url + url.pathname, ...)`) |

Not drawn:
- NEW-e2e-stub-model to C7 (Ollama client) or C11 (Ollama): the stub answers `/api/version` (line 95) and proxies `/api/*`, and its header comment says the server reads the pinned version from it, but no file in the change set points the server at this stub. No edge drawn.
- e2e-runner-features.test.ts and e2e-dry-run.test.ts spawning their own runner scripts: intra-component, not drawn.
- e2e-round-log.ts: imports only `node:fs` and `node:path`; no component edge.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked at HEAD and outside the committed range. Name reads as an audit document; content not read; no agreed component or new component is evident from its name. |
| `reports/Model roles and upgrade options.md` | Untracked at HEAD and outside the committed range. Name reads as a research document; content not read; not attributed. |
| `research_notes/Model roles and upgrade options/` (directory, 4 files: `claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md`) | Untracked at HEAD and outside the committed range. Names read as research notes; content not read; not attributed. |

Excluded from the change set by rule: `.harness/milestones.md` and `.harness/state.json` (modified, harness record), and everything under `.harness/`.

## Claim vs Observation

- C9 (Mac ops tooling, `ops/`) is claimed by this milestone's Architecture field, but the change set contains no file under `ops/` and no code that constitutes its responsibilities (LaunchAgent install, token creation, Tailscale Serve mapping, pf anchor, PWA retirement, C13/C14 install). C9 not observed.
- NEW-e2e-runner is observed in the committed change set and is not claimed in the Architecture field.
- NEW-e2e-dry-run is observed in the committed change set and is not claimed in the Architecture field.
- NEW-e2e-round-log is observed in the committed change set and is not claimed in the Architecture field.
- NEW-e2e-stub-model is observed in the committed change set and is not claimed in the Architecture field.
- Code and doc comments in the change set cite FR136 (`e2e-runner.ts` line 11) and FR138 (`e2e-runner.ts` lines 18-19, `featureFromFile`). This record does not map those to C-ids.
