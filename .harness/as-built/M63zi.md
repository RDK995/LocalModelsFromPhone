# As Built — M63zi

Baseline: 7aed7bec033f390cdd8bdd836c66d6629de18d76
Change source: git diff 7aed7bec033f390cdd8bdd836c66d6629de18d76 HEAD (branch m63zi-test-server, commits f9916eb9, facd5f61, c2bd9309, 01b6349d, fbf6289b)

Scope note: the committed change set outside `.harness/` is 4 added files, all under `server/scripts/`, 838 insertions, 0 deletions. No file under `server/src/`, `mobile/`, `ops/`, `search/` or `shared/` changed in the range.

Uncommitted (`git status --porcelain`, outside `.harness/`): three untracked entries, listed under Unmapped Files. None is an M63zi file.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test-server launcher and live check)"]
  C4["C4 — Server HTTP layer (context: unchanged; run as real server and as test copy)"]
  LD["launchd com.harness.server (context: LaunchAgent for C4, read-only)"]
  C9 -->|"spawns `bun src/index.ts` with PHONE_MODELS_* env on port 7799; probes GET /v1/jobs (test-server.ts)"| C4
  C9 -->|"GET /v1/jobs, GET /v1/features on 127.0.0.1:7789 only (live-check.ts realGet)"| C4
  C9 -->|"POST/GET /v1/projects, POST /v1/features, POST /v1/features/{id}/stop, GET /v1/features/{id} on 127.0.0.1:7799 (live-check.ts testCall)"| C4
  C9 -->|"launchctl list com.harness.server; ps -o lstart= (read-only; live-check.ts realServerProcess)"| LD
```

Diagram note: the launcher's environment also hands the child the real `job-model.json`, `coding-models.json` paths and the real Ollama URL (test-server.ts `testServerEnv`). Those are files and a URL, not components, so they appear only in Edges Observed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/test-server.ts` (launcher: start, stop, restart, status); `server/scripts/test-server-live-check.ts` (live isolation check); `server/scripts/test-server.test.ts`; `server/scripts/test-server-live-check.test.ts` (tests of the two scripts above) | Yes (Claimed Components: C9) |
| C4 | Server HTTP layer | None in the change set. Context only: `server/src/index.ts` (unchanged) is the entry point the launcher runs as a child, and the same code serves the real server on 7789. | Yes (Claimed Components: C4), but no change-set file constitutes it |
| C16 | Jobs and projects | None in the change set. Context only, by route string: `/v1/projects` and `/v1/features` calls in `test-server-live-check.ts` are served by the unchanged C4 process; architecture decision D-M36-1 and D-M53-1 place their logic in C16 (`server/src/jobs/`, unchanged). | Yes (Claimed Components: C16), but no change-set file constitutes it |
| NEW-none | — | No file in the change set was attributed to a new, unplanned component. | — |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`test-server.ts`) | C4 (test copy, port 7799) | Spawns `bun src/index.ts` (cwd `server/`, detached) with the `PHONE_MODELS_*` env; probes `GET /v1/jobs` with the test token to decide the copy is up; `stop` sends SIGTERM/SIGKILL to the recorded pid | `server/scripts/test-server.ts`: `spawn(process.execPath, ["src/index.ts"], {...})`, `answers()` fetch to `/v1/jobs`, `process.kill(pid, ...)` |
| C9 (`test-server.ts`) | Real config files and Ollama URL (not a component) | Env values name `~/.phone-models/job-model.json`, `~/.phone-models/coding-models.json` (read by the child, never written by this code) and `PHONE_MODELS_OLLAMA_URL` (default `http://127.0.0.1:11434`) | `server/scripts/test-server.ts`: `testServerEnv()` (`PHONE_MODELS_JOB_MODEL_FILE`, `PHONE_MODELS_CODING_MODELS_FILE`, `PHONE_MODELS_OLLAMA_URL`) |
| C9 (`test-server-live-check.ts`) | C4 (real server, 127.0.0.1:7789) | Read-only requests only: `GET /v1/jobs`, `GET /v1/features` with the real token; any other method throws before sending | `server/scripts/test-server-live-check.ts`: `realGet()` ("refusing: only GET may be sent to the real server"), calls at "Step 1" and "Step 5" |
| C9 (`test-server-live-check.ts`) | C4 (test copy, 127.0.0.1:7799) | `GET /v1/jobs`, `GET /v1/features`, `GET /v1/projects`, `POST /v1/projects`, `POST /v1/features`, `POST /v1/features/{id}/stop`, `GET /v1/features/{id}` with the test token; `restart()`/`stop()`/`start()` imported from `test-server.ts` | `server/scripts/test-server-live-check.ts`: `testCall(DEFAULT_TEST_PORT, ...)` with those route strings; `import { ... restart, start, stop ... } from "./test-server"` |
| C9 (`test-server-live-check.ts`) | launchd job `com.harness.server` (context) | Reads the real server's pid and start time; no load, unload or kickstart | `server/scripts/test-server-live-check.ts`: `spawnSync("launchctl", ["list", "com.harness.server"])`, `spawnSync("ps", ["-o", "lstart=", ...])` |

Not observed in the change set: no edge from any file to C5, C6, C7, C8, C10, C11, C12, C13, C14 or C16 as code. The Ollama URL reaches C11 only through the child process at run time, which this change set does not contain.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`), not part of M63zi's commits. Filename concerns the M51 series, not any M63zi responsibility. Dated 2026-10-24, before this milestone's commits of 2026-11-06. Content not inspected. |
| `reports/Model roles and upgrade options.md` | Untracked, not part of M63zi's commits. Filename concerns model roles, not any M63zi responsibility. Dated 2026-10-24. Content not inspected. |
| `research_notes/Model roles and upgrade options/` | Untracked directory, not part of M63zi's commits. Name concerns model roles, not any M63zi responsibility. Dated 2026-10-24. Contents not inspected. |

## Claim vs Observation

- C4 is claimed. No file in the change set constitutes C4: nothing under `server/src/` changed. The launcher runs the unchanged `server/src/index.ts` as a child, and the live check sends it requests. C4 is recorded as context, not as an observed component.
- C16 is claimed. No file in the change set constitutes C16: nothing under `server/src/jobs/` changed. Its routes are called by the live check (see Edges Observed), but those routes are served by the unchanged C4 process. C16 is recorded as context, not as an observed component.
- C9 is claimed and observed, but the observed files are at `server/scripts/`, while C9's agreed Location is `ops/`. The C9 responsibility text in `architecture.md` does not name a test-server launcher or a live isolation check; the attribution to C9 follows the role stated in deviation D-M63zi-1.
