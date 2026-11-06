## M63zi — A second, test-only copy of the server starts on the Mac from the current code, listening on the Mac only, with its own token and empty jobs, features and projects, and nothing it does reaches the owner's server

Status: DONE

### Outcome

FR134 (AC132), first slice of the 2026-11-06 automatic end-to-end loop batch (FR134-FR138). Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, seam checked: the live part is a short check on the Mac of the launcher this milestone builds, touching only the test server and read-only GETs to the real server (no owner session, no real-server restart), so it is not split. About 2-3 production files, 3-4 worker tasks. Start, stop and restart commands run a second copy of the server from the current branch's code on its own port (not 7789), bound to 127.0.0.1 only (never served on the tailnet, so not reachable from the phone), with its own token file, jobs, features and worktrees folders, projects list and projects folder (e.g. under a test-only home such as ~/.phone-models-test/), while using the same Ollama, job model and coding/feature/review model settings as the real server (read, never written). The loop may start, stop and restart it without the owner's OK; the real server is never restarted. Reconnaissance: server/src/index.ts main() already reads PHONE_MODELS_PORT, PHONE_MODELS_TOKEN_FILE, PHONE_MODELS_PROJECTS_FILE (with its projects_root field), PHONE_MODELS_JOBS_DIR, PHONE_MODELS_FEATURES_DIR, PHONE_MODELS_WORKTREES_DIR, PHONE_MODELS_JOB_MODEL_FILE and PHONE_MODELS_CODING_MODELS_FILE and refuses to run unless bound to 127.0.0.1, so the launcher is likely a script beside ops/scripts/ or server/scripts/ that sets these; re-check from source every path the server writes (logs included) so none is shared with the real server. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR134. Traces to: FR134, FR13, FR14, FR63, AC132.

### Architecture

C4, C9, C16

### As-Built

.harness/as-built/M63zi.md - RECORDED: 4 of 7 files attributed to C9, 5 edges observed, 3 claim mismatches (C4 and C16 claimed but no change-set file constitutes them; C9 observed at server/scripts/ not its ops/ Location).

### Acceptance Criteria

- [x] **M63zi-AC1**: A start command run on the Mac starts the test server from the current branch's code on its own port (not 7789), bound to 127.0.0.1 only (a request to that port on the Mac's tailnet or LAN address is refused), with its own token; its authenticated GET /v1/jobs, /v1/features and /v1/projects return empty lists, and a request carrying the real server's token is refused (FR134, AC132).
- [x] **M63zi-AC2**: Tests show the test server's jobs, features and worktrees folders, projects list and projects folder are its own and none is a path the real server uses, while its Ollama address, job model and coding/feature/review model settings are the real server's, read and never written (FR134).
- [x] **M63zi-AC3**: Stop and restart commands stop and restart only the test server, and restart picks up the current code: com.harness.server's pid and start time are the same before and after, and no owner OK is asked for (FR134).
- [x] **M63zi-AC4**: Live check on the Mac (AC132): a feature made on the test server (in a new empty project it creates, then stopped there) does not appear in the real server's GET /v1/features; the real server's jobs, features and projects files and folder listings are byte-identical (sha256) before and after; the real server got only GET requests and was not restarted; evidence filed under `.harness/evidence/M63zi/` (FR134, AC132).

### Baseline

7aed7bec033f390cdd8bdd836c66d6629de18d76 on m63zi-test-server

### Evidence

- M63zi-T1 (launcher `server/scripts/test-server.ts` + `server/scripts/test-server.test.ts`) — Mid (sonnet) attempt 3 FAIL at verification: tests exit 0 (7/0) and typecheck 0, files allowed, no test weakened, but the sha256/mtime check of the real config files after stop and restart was unasserted (.harness/evidence/M63zi-T1-verifier.log) → missing assertions split to M63zi-T1b.
- M63zi-T1b (stop/restart byte-identity assertions) — Cheap (haiku) attempt 1 PASS; joint T1+T1b verifier exit 0, 7 pass 0 fail, 96 expect(), typecheck 0 (.harness/evidence/M63zi-T1-T1b-verifier.log). Covers M63zi-AC1 (test part: empty lists, 401 for another token, 0600 token, non-loopback address refused), M63zi-AC2 (all of it), M63zi-AC3 (test part: restart new pid, stop closes port, stop refuses a non-test pid).
- M63zi-T2 (live isolation check `server/scripts/test-server-live-check.ts` + unit test `server/scripts/test-server-live-check.test.ts`) — Mid (sonnet) attempt 3 BLOCKED (BUSY, packet AC4): unit test red then 5 pass 0 fail, typecheck 0, live run exit 2 "BUSY: 0 job(s), 1 feature(s) active" (.harness/evidence/M63zi-T2-worker.log). Real server got GET /v1/jobs and GET /v1/features only; test server never started (status: not running, port 7799). Not verified and not committed: the two script files are left untracked on the branch until the live run can complete. Orchestrator re-check by GET 2026-11-06: feature a32f6a77 (test-frontend-4) state `running`, 65 jobs, none running/queued/clarifying (57 ready_for_sign_off, 3 stuck, 2 waiting_for_you, 2 approved, 1 thrown_away).
- Architecture deviation D-M63zi-1 recorded in .harness/architecture.md (Material: no).
- Owner decision, 2026-11-06 (unblocks the escalation below; recorded verbatim): "Waiting isn't busy (Recommended)". The check counts the real server as busy only when something is actually running or queued (a job running/queued, or a feature step actually executing), not when a feature or job only waits for the owner. The later loop uses the same rule. This matches FR136's wording ("has a job or feature step running"), so no requirements change. Status BLOCKED -> IN_PROGRESS; packet .harness/tasks/M63zi-T2.md amended with this busy rule.
- M63zi-T2 re-run after the owner decision — Mid (sonnet), attempt 3 re-dispatched at the same tier to a fresh worker on the amended packet, PASS: busy rule in exported `isRealServerBusy`; unit 9 pass 0 fail, typecheck 0, live run exit 0. Verifier re-ran the packet Tests: exit 0, 9/0, typecheck 0, live 11/11 PASS (.harness/evidence/M63zi-T2-verifier.log, .harness/evidence/M63zi/report.md, live-check.json, requests.log, server.log); test feature 740a3785 absent from the real GET /v1/features; real fingerprints byte-identical; 3 requests to 7789, all GET; com.harness.server pid 54255 and start time unchanged; test server left stopped. Worker run kept in .harness/evidence/M63zi/worker-run/. Red-first worker-claimed only. Committed 01b6349d. Covers M63zi-AC4 and the live parts of M63zi-AC1 and M63zi-AC3.
- BLOCKED 2026-11-06 (Human Escalation Contract):
  Problem: the live isolation check refuses to start while the owner's server has a feature in a working state. Feature a32f6a77 (test-frontend-4, the M64 feature left to the owner) reports state `running`, although no job of it is running, queued or clarifying (two jobs are waiting_for_you). So the check stops as BUSY. Because AC105 now makes M64's phone run wait for this loop, and this check waits for a32f6a77 to stop being `running`, the two wait on each other.
  Requirement/milestone affected: M63zi-AC4 (live check, AC132), live parts of M63zi-AC1 and M63zi-AC3; packet M63zi-T2 AC4 ("If step 1 reports BUSY, do not wait or retry"); FR136's later busy rule (M63zk) will face the same question.
  Attempts made: 1. M63zi-T2 Mid attempt 3: script built and unit-tested; live run exit 2 BUSY on feature a32f6a77 `running` (.harness/evidence/M63zi-T2-worker.log). 2. Orchestrator GET re-check of /v1/features and /v1/jobs and /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f: same state; no job running, queued or clarifying; nothing restarted or written.
  Remaining issue: whether a feature whose state is `running` but whose jobs are all idle or waiting on the owner counts as busy for the live check (and FR136's busy check).
  Recommended decision: count the owner's server as busy only when a job is actually running, queued or clarifying (or a feature is asking or planning), not when a feature is `running` but waiting on the owner; the check sends the owner's server GET requests only, so it cannot disturb the waiting feature. Alternative: the owner stops or finishes a32f6a77 first (M64 work), or the test-only check is allowed to run anyway this once.

### Validation

- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/test-server.test.ts scripts/test-server-live-check.test.ts && bun run typecheck` (focused only, owner 2026-10-18); live check `bun scripts/test-server-live-check.ts` may be re-run (test server only, GET-only to the real server; exits 2 BUSY under the owner's busy rule). Evidence: .harness/evidence/M63zi-T1-T1b-verifier.log, .harness/evidence/M63zi-T2-verifier.log, .harness/evidence/M63zi/report.md.

### Review

- Cycle 1 (2026-11-06): PASS, tier Mid, model sonnet, reason HIGHEST_TASK_MID, scope FULL, diff 7aed7bec..fbf6289b. AC1-AC4 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran the two new test files (16 pass, 0 fail) and typecheck (exit 0).

### Review Cycles

0

### Follow-ups

- M63zi-T2 red-first step is worker-claimed only (verifier found no failing-run output in the record).
- .harness/evidence/M63zi/live-check.json is ~13 MB (saves the real server's full jobs/features bodies, as the packet asked); later loop runs may want to save only ids and states.
- Size/shape: 4 criteria (run it); shape OK (the start command and HTTP requests to the running test server, plus the live check). Signal IMPLEMENTATION_PLUS_LIVE_PROOF only - seam checked, not split. About 2-3 production files, 3-4 worker tasks.
- Architecture has no Requirement Coverage row for FR134-FR138: record a deviation for the test server and runner (expected Material: no - Mac-side test tooling under C9 and server/scripts, no production boundary, technology or ownership change); if implementation finds it needs a new component or a change to C4's binding, that is material and needs the owner's agreement first.
- Ordering: Planned 2026-11-06 after requirements commit bd728997 (FR134-FR138, AC132-AC135, AC105 amended: the M64 phone run waits until the automatic loop's end condition is met). Inserted before M64 after M63zh (suffixed, not renumbered). Order M63zi (test server on its own loopback port, token and folders; FR134, AC132) -> M63zj (runner plays the owner on one feature to a pass with a stubbed model and leaves the run folder; FR135, AC133 pass part) -> M63zk (runner's failure stops, never-retry rule and the busy check on the real server; FR136, AC133 rest) -> M63zl (routine, test features file, stubbed dry run with round log and diagnosis; FR137, FR138, AC134; end-of-batch server typecheck and full suite, AC135 part) -> M63zm (one live round with the real model on feature (a), AC135) -> any fix milestones the loop's later rounds plan (FR137 step 4, each planned when the owner says yes) -> M64 (one final phone run, AC105). The test server comes first because every later slice runs against it and its isolation from the owner's data is the property most costly to get wrong; the runner's pass path then proves the HTTP walk end to end before failure handling deepens it; the routine needs a working runner for its dry run; the live round is last and proof only.
