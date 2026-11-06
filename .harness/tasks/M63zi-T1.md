TASK M63zi-T1 — test-server launcher: its own home, port, token and folders; start, stop, restart, status

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new Bun script plus its tests; process lifecycle of a child server is bounded (pid file, one port) and settled by spawning the real entry point in a temp home; no change to server/src.

Goal:
A new script `server/scripts/test-server.ts` runs a second, test-only copy of the server (the real entry point `server/src/index.ts`, from the current working tree) with its own port, token and data folders, and offers `start`, `stop`, `restart` and `status` commands. Nothing in `server/src` changes: the server already reads every path from env vars (see `server/src/index.ts` main(), lines 118-164).

Background (decided, do not re-decide):
- Test home: default `~/.phone-models-test/` (overridable by env `PHONE_MODELS_TEST_HOME` or a `--home <dir>` flag, used by tests). Test port: default `7799` (overridable by `--port`); the launcher refuses port 7789 (the owner's real server) and refuses a home that equals or lies inside `~/.phone-models/` or the real projects root `~/Projects/ken-code/`.
- Inside the test home: `token` (mode 0600, a fresh random token made on first start if missing — reuse/mirror `ops/src/token.ts` if convenient), `jobs/`, `features/`, `worktrees/`, `projects.json` (written once if missing as `{"projects_root": "<home>/projects", "projects": []}` — projects_root MUST be set, because the server's default projects root is the real `~/Projects/ken-code`, see server/src/jobs/projects.ts:16 and :100), `projects/`, `server.log` (the child's stdout+stderr; the real server logs to ~/Library/Logs/phone-models/server.log — never write there), `server.pid`.
- Env given to the child (exactly these PHONE_MODELS_* keys are set by the launcher; others inherited only if not PHONE_MODELS_*): PHONE_MODELS_PORT, PHONE_MODELS_TOKEN_FILE, PHONE_MODELS_JOBS_DIR, PHONE_MODELS_FEATURES_DIR, PHONE_MODELS_WORKTREES_DIR, PHONE_MODELS_PROJECTS_FILE -> the test home paths above; PHONE_MODELS_JOB_MODEL_FILE and PHONE_MODELS_CODING_MODELS_FILE -> the REAL server's files (`~/.phone-models/job-model.json`, `~/.phone-models/coding-models.json`; these hold the job, review and coding model settings; the feature model comes from the job model config) — read by the server, never written by the launcher; PHONE_MODELS_OLLAMA_URL -> the real server's Ollama (`http://127.0.0.1:11434`). Tests may inject the "real" config file paths and the Ollama URL (e.g. via options/flags such as `--real-home <dir>` and `--ollama-url`) so that tests never read the owner's real files; the defaults are the real ones.
- The child is `bun src/index.ts` with cwd `server/` of the repo the script lives in (so restart picks up the current code), detached from the launcher so `start` returns while the server keeps running; its pid goes to `server.pid`. `start` waits (bounded, e.g. 15 s) until an authenticated `GET /v1/jobs` on 127.0.0.1:<port> answers 200, and fails with the log tail otherwise; if a live test server is already recorded, `start` says so and does not start a second.
- `stop` kills ONLY the pid in `server.pid`, and only after checking that pid's command line (e.g. `ps -o command= -p <pid>`) is `bun src/index.ts` AND its environment/port is the test one (e.g. check that the process listens on the test port via `lsof -nP -a -p <pid> -iTCP:<port> -sTCP:LISTEN`); otherwise it refuses and leaves the process alone. It never uses launchctl, never touches `com.harness.server`, never kills by name. `restart` = stop then start. `status` prints whether it is running, pid, port, home.
- The launcher sends no request to port 7789 and asks for no confirmation (the loop may start/stop/restart the test server without the owner's OK).
- Export the pure pieces for tests, e.g. `testServerPaths(home)`, `testServerEnv(opts)`, `prepareTestHome(opts)`, `assertIsolated(paths, realPaths)`, plus `start/stop/restart/status` functions; the CLI is `if (import.meta.main)` with argv parsing. Follow the style of server/scripts/m51-live-jobs.ts.

Relevant Requirements:
FR134 (.harness/requirements.md line ~1540), AC132 (line ~2612). Milestone criteria M63zi-AC1, M63zi-AC2, M63zi-AC3 (.harness/milestones.md, section "## M63zi").

Acceptance Criteria (for this task):
1. (M63zi-AC2) Tests show: every test-home path (token, jobs, features, worktrees, projects.json, projects root inside it, log, pid) is under the test home and none equals or is inside `~/.phone-models/`, `~/Projects/ken-code/` or `~/Library/Logs/phone-models/` (use `homedir()` for the real ones); the env sets the job-model and coding-models files and Ollama URL to the real values by default; `assertIsolated` throws for a home inside a real path and `start` refuses port 7789; preparing the home and starting/stopping the server leaves injected "real" job-model and coding-models files byte-identical (sha256) and unchanged in mtime.
2. (M63zi-AC1) An integration test in a temp home (mkdtemp; inject temp "real" config files — a valid job-model JSON like `{"model":"x","num_ctx":4096,"review_model":"x"}` and a valid coding-models JSON; read server/src/jobs/jobModel.ts and server/src/codingModels.ts for valid shapes — and an Ollama URL pointing at a fake, e.g. server/scripts/fake-ollama.ts or an in-test Bun.serve, if startup needs Ollama) runs `start` on a free test port and shows: authenticated GET /v1/jobs, /v1/features and /v1/projects answer 200 with empty lists (read the routes for the exact JSON shape); the same requests with a different token (stand-in for the real server's token) answer 401/refused; the token file is mode 0600; a request to the same port on a non-loopback IPv4 address of this Mac (from `os.networkInterfaces()`; skip that one assertion with a logged note only if the Mac has none) is refused (connection error).
3. (M63zi-AC3) The same integration test shows `restart` gives a new pid whose process started after the old one ended and serves again; `stop` leaves the port closed and the pid gone; `stop` with a pid file naming a process that is not the test server (e.g. a spawned `sleep 30`) refuses and that process is still alive afterwards (then the test kills it). The test always stops what it started (afterAll), even on failure.
4. Red first: write the tests, run them and see them fail (module missing), then implement, then refactor. Test names prefixed `M63zi-AC1:`, `M63zi-AC2:`, `M63zi-AC3:`.

Relevant Files:
- server/src/index.ts (env vars, loopback refusal)
- server/src/jobs/projects.ts, server/src/jobs/jobModel.ts, server/src/codingModels.ts (config shapes)
- server/src/http/server.ts and route files for GET /v1/jobs, /v1/features, /v1/projects shapes
- server/scripts/m51-live-jobs.ts and .test.ts (script/test style), server/scripts/fake-ollama.ts
- ops/src/token.ts (token making)

Files Allowed To Change:
- server/scripts/test-server.ts (new)
- server/scripts/test-server.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Do NOT edit any existing test file or anything under server/src.
- NEVER touch the owner's real server: no request to 127.0.0.1:7789, no launchctl, never read or write anything under ~/.phone-models/ or ~/Projects/ken-code/ in tests (inject temp paths), never run the launcher with its default home in this task.
- Do not use git stash / restore / reset / clean. Do not commit.
- Run only the focused tests below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
