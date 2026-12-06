## M63zzt — The fix loop restarts on the fixed menu with the trial job model: 5 fresh tries of the front-end screen test feature, started with no one at the keyboard

Status: DONE

### Outcome

AC164 (live proof; FR137, FR163-FR167). Proof only. Signals: none (proof only, no implementation). Starts only after M63zzq, M63zzr, M63zzs, M63zzu, M63zzv and M63zzn are DONE and on the branch the test server runs. Owner's answer 2026-11-08, via question in chat (which job model for the restart): "Keep the trial model". So the test server is restarted through the trial wrapper `bash /Users/ryankenny/.phone-models-trial/test-server.sh` (test-server.ts with `--real-home ~/.phone-models-trial`), the job model stays `qwen3.6:35b-a3b` (review model `qwen3.8:27b`) from `~/.phone-models-trial/job-model.json`, and the real server's `~/.phone-models` is untouched. A read-only pre-check (no runner or driver running; test server status; real server pid and start time, GET only; the trial job model file), then the test server restart through the wrapper, then the driver started once with `--round 0 --feature e2e-front-end-screen` (round limit 5 = 5 tries) and `--test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`, with no owner OK asked (FR137 standing OK). DONE once the driver is running and its first run has started and been recorded in `.harness/evidence/e2e/round-log.md`; the runs after that are the driver's own work.

Owns: none (traces only). Traces to: AC164, FR137, FR141, FR163, FR164, FR165, FR166, FR167, FR160.

### Architecture

C16

### As-Built

.harness/as-built/M63zzt.md — NOTHING TO RECORD; 0 of 0 files attributed (proof only); 1 claim mismatch: C16 claimed but no file outside .harness/ changed

### Acceptance Criteria

- [x] **M63zzt-AC1**: The pre-check is recorded: no runner or driver process running; the real server untouched (GET only, pid and start time unchanged) and `~/.phone-models` unchanged; `~/.phone-models-trial/job-model.json` names `qwen3.6:35b-a3b` with review model `qwen3.8:27b`; the branch the test server runs contains M63zzq-M63zzv and M63zzn; the test server is restarted through `bash /Users/ryankenny/.phone-models-trial/test-server.sh` and answers on the test port (AC164).
- [x] **M63zzt-AC2**: The driver is started once with `--round 0 --feature e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`; its state shows it running; the round log gains a new run entry for e2e-front-end-screen and the run folder holds a job whose events show menu checks (`checks_frozen` with no `step_definitions` model call) or a recorded stop reason (AC164).

### Baseline

a3acf596861e747137f9e6e962a5218b3562a973 on m63zzt-restart-loop-trial-model

### Evidence

- T0 archive settled M63zzv (state-file rule) — Cheap (haiku), attempt 1, PASS; verifier PASS (`.harness/evidence/M63zzt-T0-verifier.log`); commit d54c5f6c.
- T1 read-only pre-check + test server restart through the trial wrapper — Mid (sonnet), attempt 3, PASS — routed Mid: NOT_LOW_RISK (live environment, real server must stay untouched); verifier PASS (`.harness/evidence/M63zzt-T1-verifier.log`); record `.harness/evidence/M63zzt/precheck.md`; commit 8a27dbbb.
- T2 driver started once, first run recorded — Mid (sonnet), attempt 3, PASS — routed Mid: NOT_LOW_RISK (long-lived live process, must start exactly once); verifier PASS (`.harness/evidence/M63zzt-T2-verifier.log`); record `.harness/evidence/M63zzt/driver-start.md`.
- AC1: driver `not running (last outcome: round-limit: round limit 5 reached)`, no e2e-driver/e2e-runner process (only build-menu.ts pid 93005 and this claude session pid 3232); real server 127.0.0.1:7789 pid 54255 started Thu Nov 5 22:13:12 2026 before and after, GET /health 401 only; `~/.phone-models` listing and sha256 of job-model.json/projects.json unchanged; `~/.phone-models-trial/job-model.json` = `{"model": "qwen3.6:35b-a3b", "num_ctx": 32768, "review_model": "qwen3.8:27b"}`; HEAD a3acf596 on m63zzt-restart-loop-trial-model contains M63zzq 4274413e, M63zzr ff38b21e, M63zzs ebb18d3b, M63zzu cc7860c1, M63zzv 5f1d3120, M63zzn a3acf596 (merge-base --is-ancestor 0); `bash /Users/ryankenny/.phone-models-trial/test-server.sh restart` -> `restarted: pid 3933, port 7799`, GET 127.0.0.1:7799/health 401; pid 3933 env PHONE_MODELS_JOB_MODEL_FILE=/Users/ryankenny/.phone-models-trial/job-model.json.
- AC2: `bun run scripts/e2e-driver.ts start --round 0 --feature e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"` -> `driver started: pid 4364`, exit 0 (one driver `run` line in driver/commands.log at 2026-11-08T19:58:39.938Z with those args); status `running: pid 4364, current step: build (milestone M63zzw)`; round log `## Run 20` (line 437): Round 0, Feature e2e-front-end-screen, run id 2026-11-08T19-58-40-104Z-bc9ly9, Result fail, Runner's reason `POST /v1/projects was refused with 409: A project named "e2e-front-end-screen" already exists.`; report.md `Where it stopped: in the project stage, with the feature in state "not started"`; jobs/ empty, checks_frozen 0, step_definitions 0 — case (b) recorded stop reason holds, case (a) not shown.

### Validation

- `cd server && bun run scripts/e2e-driver.ts status` — `running: pid 4364, ...` (read-only)
- `grep -n '^## Run ' .harness/evidence/e2e/round-log.md | tail -1` — `437:## Run 20`; `sed -n '/^## Run 20$/,$p' .harness/evidence/e2e/round-log.md`
- `lsof -nP -iTCP:7789 -sTCP:LISTEN` + `ps -o pid,lstart -p <pid>` — pid 54255, Thu Nov 5 22:13:12 2026 (unchanged)
- `bash /Users/ryankenny/.phone-models-trial/test-server.sh status` — running pid 3933 port 7799
- No code changed: no tests or typecheck apply (proof-only milestone).

### Review

- Cycle 1 (2026-11-08): PASS — reviewer tier Mid, model sonnet, reason REVIEW_FLOOR; diff a3acf596..4aeeed68 (M63zzt commits d54c5f6c, 8a27dbbb, 4aeeed68; 8f2e4740 and 86aa82ca in range are other work). AC1 PASS, AC2 PASS (AC2 met by a recorded stop reason: Run 20 stopped on 409 name_taken, routed to M63zzw). Findings 0/0/0. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 with M63zzq; amended the same day to the owner's "Keep the trial model". 2 criteria; proof only. After it: the loop's own runs; M64 stays after.
- First live run (Run 20) failed in the project stage on a leftover test project (409 name taken) before any job existed, so menu checks (`checks_frozen` without a `step_definitions` call) are not shown yet; the driver diagnosed it and planned and is building fix milestone M63zzw (FR168/AC167). The menu-check proof is the loop's later runs.
- Shared checkout: the driver's steps run in this same repository. It committed its diagnosis/plan (8f2e4740, 86aa82ca) on top of this milestone's branch and its build session switched the checkout to `m63zzw-leftover-project-cleared`. So `git diff <Baseline> m63zzt-restart-loop-trial-model` includes those two driver commits (not M63zzt work; M63zzt's own commits are d54c5f6c, 8a27dbbb and the phase-record commit). Review must read this branch by ref (git show/diff) and must not check it out while the driver runs. The M63zzt record was also written into the working-tree copy so the loop sees REVIEW.
- precheck.md cosmetic: the restart's exit line is blank and the verification command wraps; the wrapper status after the restart shows it running.
