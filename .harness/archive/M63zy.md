## M63zy — The loop's background sessions run with the harness loaded; the loop checks for it at start and before each build or review, and stops and tells the owner if it is missing

Status: DONE

### Outcome

FR145 (AC143). Owner 2026-11-07: "I want this fixed", "Stop it now, fix first (Recommended)", "Stop and message me (Recommended)", "Yes, write it and build it (Recommended)". Not a fix-loop round; built by a normal harness:implement session (the owner's, with the plugin), NOT by the driver. Driver tooling only, no app code. Signals: none (one subsystem, Mac ops / e2e tooling C9: sessionCommand and the build/review prompts in server/scripts/e2e-driver-sessions.ts (~lines 207-275), signInCheck and the start path in server/scripts/e2e-driver.ts (~lines 406-430, 590-640), the loop's step runner in server/scripts/e2e-driver-core.ts, routine.md's start-options paragraph, and new tests beside e2e-driver-sessions.test.ts / e2e-driver.test.ts / e2e-driver-core.test.ts; about 3 production files; 2-3 worker tasks; one outcome). Every headless session gets `--plugin-dir <folder>` (default /Users/ryankenny/Tools/AgenticCodingHarness, a start option overrides). At start the driver checks <folder>/skills/implement/SKILL.md exists and the one-turn check session (same folder) says it sees `harness:implement`; else no step runs, the loop ends with a new harness-missing stop kind and one plain-words ntfy alert. Before each build/review step the folder is re-checked; missing -> same stop before the session starts. Build/review prompts add: if /harness:implement is not available, do not follow its steps by hand; set the milestone BLOCKED saying the harness was not loaded. No secret written (FR142); no existing test's assertions change. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). Live proof: one real `check` run on the Mac (one-turn session only) reporting the skill visible; the real server (127.0.0.1:7789) is not touched. Afterwards the driver is restarted: `cd server && bun run scripts/e2e-driver.ts start --round 5 --start-at build --milestone M63zx --feature e2e-front-end-screen` (owner OK given: "restarts the loop").

Owns: FR145. Traces to: FR145, AC143, FR141, FR142, AC139, AC140.

### Architecture

C9

### As-Built

.harness/as-built/M63zy.md: RECORDED, C9 observed (6 of 10 files attributed), 5 edges, 0 claim mismatches.

### Acceptance Criteria

- [x] **M63zy-AC1**: Driver session tests show every session command (diagnose, plan-fix, build, review, check) carries `--plugin-dir` with /Users/ryankenny/Tools/AgenticCodingHarness by default, and the other folder when the start option names one (AC143, FR145 (1)).
- [x] **M63zy-AC2**: Driver tests with a stubbed claude show a start whose folder lacks `skills/implement/SKILL.md`, or whose check session does not report `harness:implement`, runs no step, ends with the harness-missing stop and sends exactly one plain-words alert; and a build or review step whose folder has gone missing stops the loop the same way before any session starts (AC143, FR145 (2), (3)).
- [x] **M63zy-AC3**: Tests show the build and review prompts hold the rule not to follow the implement steps by hand when the skill is unavailable, but to set the milestone BLOCKED saying the harness was not loaded (AC143, FR145 (4)).
- [x] **M63zy-AC4**: No existing test's assertions changed (git diff of existing test files shows no changed expect lines); no secret appears in any changed file or log; server typecheck and the milestone's focused tests pass with counts recorded; one real `check` run on the Mac reports the skill visible, recorded under evidence (AC143, FR145 (5), FR142).

### Baseline

c2bad2612aa4f215cbb6d25d2b620b2346b4e2b7 on m63zy-harness-plugin-loaded

### Evidence

- T1 — plugin-dir, harness checks, harness-missing stop, BLOCKED prompt rule (AC1-AC3, AC4 test part): Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS. Packet `.harness/tasks/M63zy-T1.md`; verifier `.harness/evidence/M63zy-T1-verifier.log`: 186 pass 0 fail (952 expects) across e2e-driver-sessions/driver/core/practice tests, tsc exit 0; no existing expect line removed or changed (setup-only edits). Verifier's out-of-list file `server/scripts/e2e-runner-package.test.ts` is the stopped driver's untracked M63zx leftover (mtime 17:20:28, before baseline commit 17:21:45), not T1 output; left untouched. `check` keeps stdout `signed in` (existing expect) and prints `harness:implement visible` on stderr.
- T2 — live `check` run (AC4 live part): Cheap (BOUNDED_LOW_RISK), attempt 1, PASS. Packet `.harness/tasks/M63zy-T2.md`; record `.harness/evidence/M63zy/live-check.md`: one real run `bun run scripts/e2e-driver.ts check --plugin-dir /Users/ryankenny/Tools/AgenticCodingHarness` at 2026-11-07T17:35:41Z, stdout `signed in`, stderr `harness:implement visible`, EXIT_STATUS=0, nothing redacted. Verifier (record-level, did not re-run per packet's one-run rule): commands.log line 53 matches verbatim; steps/check.log 17:35:43Z is_error false, result "ok", num_turns 1; argv carries `--plugin-dir` (e2e-driver-sessions.ts:273-274, folder passed via e2e-driver.ts:437/674/529) while the commands.log line is a hand-written template that omits it (e2e-driver.ts:452); no credential strings; `git diff a2d7d00a -- server` empty, tests weakened NO. Worker's first try wrapped in `timeout` (not installed), never started the driver; no commands.log entry for it.

### Validation

- Focused (reviewer runs once): `cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-practice.test.ts` (T1 verifier: 186 pass 0 fail, 952 expects) and `cd server && bunx tsc --noEmit` (T1 verifier: exit 0). Artifacts: `.harness/evidence/M63zy-T1-verifier.log`, `.harness/evidence/M63zy/live-check.md`. Full suite not run (owner 2026-10-18).

### Review

Cycle 1: PASS (tier Mid, model sonnet; T1 Mid/sonnet, T2 Cheap/haiku; diff c2bad261..5c303bb6). AC1-AC4 PASS; findings 0 blocker / 0 important / 0 optional (no report file; validation .harness/evidence/M63zy-review.log: 186 pass 0 fail, tsc clean). Live check not re-run by reviewer (packet allows one real run).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 in a requirements session; ordered ahead of M63zx so Round 5 is built with the harness loaded. 4 criteria; shape OK; signals none; one outcome, not split. Pickup check 2026-11-07: 4 criteria (run); shape OK (AC2/AC4 through the driver `start`/`check` commands); signal IMPLEMENTATION_PLUS_LIVE_PROOF counted for the live `check` run, seam checked: the proof is one one-turn check session, not split.
- The driver was stopped mid M63zx build; its unreviewed partial changes (e2e-runner.ts +55, two route-list test edits) are in `git stash` "M63zx partial build by driver session ..." on branch m63zx-runner-package-answers. M63zx's build may start fresh; the stash is not evidence.

