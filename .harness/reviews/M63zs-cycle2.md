# M63zs review, cycle 2

Verdict: CHANGES REQUIRED
Diff reviewed: `git diff d2c1ab7cd9968f92f0c08cc7eeedc311de43a0fc HEAD` (correction diff, HEAD e1053af8), branch m63zs-loop-driver.
Scope: SUBSTANTIVE (one production-code fix with tests, plus one routine record).

## Cycle 1 findings: status at e1053af8

- F1 resolved: e2e-driver-core.ts attempt() checks stopRequested() after an unfinished attempt and throws stop-requested; core test "stop-requested during the retry attempt" covers it.
- F2 resolved for (a) and (b): new StopKind fix-needs-test-change with its own text; real-server-busy reworded; core and driver tests. A regression in (a)'s mapping is N1 below.
- F3 resolved in the prompt (commonRules(ctx, true) for build/review; sessions tests for both prompt kinds). The routine was not brought in line: N2.
- F4 resolved: run()'s catch sends one guarded alert and tries endRoundLog; driver test with a non-JSON features file. Edge: O-a.
- F5 resolved: D-M63zs-1 recorded in architecture.md, following the D-M63zi-1 pattern for Requirement Coverage.
- O1, O2, O3 resolved, each with a test.

## Validation (re-run by the reviewer at e1053af8)

- Focused tests (7 e2e-* files under server/scripts): 147 pass, 0 fail, 764 expect() calls, exit 0.
- Strict tsc over the driver files (the milestone's Validation command): exit 0, no output.
- `cd server && bun run typecheck`: exit 0.
- Full log: .harness/evidence/M63zs-review-cycle2.log. The whole suite was not run, by the owner's standing rule (focused tests only per milestone), which the caller passed on.
- No real alert was sent, nothing was sent to 127.0.0.1:7789, and ~/.config/harness-e2e/alert.json was not read.

## Acceptance criteria

Acceptance Criterion: M63zs-AC1. One documented command starts the driver in the background; the practice run shows it survives the starting shell exiting, keeps the Mac awake, and runs the steps in FR137's order with each judgement step as its own fresh process.
Implementation Evidence: server/scripts/e2e-driver.ts start/run/runChild (not changed in this range apart from the alert and round-log wiring in run()); e2e-driver-core.ts body() order (changed only by O3 and F2a).
Test Evidence: e2e-driver-practice.test.ts (practice scenarios, shell exited, caffeinate, distinct judgement pids); e2e-driver.test.ts "start, status, stop". Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zs-AC2. In the practice run a pass goes on to the next feature, and a fail goes through diagnose, amend, plan, build, review, test-server restart with move-aside, and the re-run, each recorded in a practice round log.
Implementation Evidence: e2e-driver-core.ts body() :207-259; e2e-driver.ts restart; round-log sink now using runFolderFor (O2).
Test Evidence: e2e-driver-core.test.ts pass/fail sequence tests and the new O3 streak test; practice "full" scenario; e2e-driver.test.ts "round log sink run folder (O2)". Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zs-AC3. The practice run stops at a planted no-fix diagnosis and at a planted step that fails twice; each stop sends the alert with a plain-words reason; the stop command ends a running loop cleanly with the round log kept.
Implementation Evidence: e2e-driver-core.ts attempt() :166-182 (the F1 check after an unfinished attempt), finish(); e2e-driver.ts stop.
Test Evidence: practice no-fix, failed-twice and stop-command scenarios; e2e-driver-core.test.ts "stop-requested during the retry attempt is a stop, not a second failure (F1)" and the existing stop tests. Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zs-AC4. One real alert sent by the driver's alert sender is recorded as reaching the owner's phone, and the routine describes the driver-run loop with every judgement step's session given only its own inputs.
Implementation Evidence: server/scripts/e2e-alert.ts (not changed in this range); .harness/e2e/routine.md (3).4 updated for the new plan-fix stop.
Test Evidence: .harness/evidence/e2e/driver/alert-test-send.md and .harness/e2e/driver-alert.md (send HTTP 200 and the owner's recorded receipt); e2e-alert.test.ts; e2e-driver-sessions.test.ts input tests. Re-run here: pass. The routine's description of each session's inputs is still right. Its branch rule is now out of date (N2), but that is not the inputs this criterion names.
Result: PASS

Acceptance Criterion: M63zs-AC5. Sessions are started without push rights and refuse main; the practice run sent nothing to 127.0.0.1:7789; server typecheck and the focused tests pass with counts recorded.
Implementation Evidence: e2e-driver-sessions.ts SESSION_DENY_RULES (unchanged: push, merge, checkout/switch main still denied), commonRules :120-135 (build/review may create the milestone's own work branch, still never main and never push); e2e-driver-core.ts branchCheck before every attempt.
Test Evidence: e2e-driver-sessions.test.ts new build/review test (allows the own work branch, forbids main and push) and the diagnose/plan-fix test (current branch only); e2e-driver.test.ts branchCheck on main; practice has7789 false; counts above.
Result: PASS

## Findings

### N1
Severity:
IMPORTANT

Problem:
The F2a correction lets an empty plan-fix stop reason start build sessions for a milestone with no id. planFix maps any fix-plan.json `{"milestone": null, "stop": <string>}` to `{ finished: true, stop: j.stop }`, which includes `"stop": ""`. The core then checks `if (plan.stop)`. An empty string counts as false there, so no stop is thrown. `plan.milestone ?? ""` gives an empty milestone, and buildAndReview("") starts an unattended, bypassPermissions build session (`/harness:implement ` with no id, up to 3 hours). milestoneStatus("") finds no status, so the step is not finished and runs a second time before failed-twice. Before the correction, this input returned not finished and no build session ran. So this is a regression.

Evidence:
server/scripts/e2e-driver.ts:336-337 (`typeof j.stop === "string"` accepts ""); server/scripts/e2e-driver-core.ts:254-256 (truthiness check, then `plan.milestone ?? ""` passed to buildAndReview). No test covers an empty or whitespace-only stop.

Why it matters:
Two edit-and-commit sessions with no person at the keyboard would run with no milestone named. The implement skill could then choose some other milestone to work on. That goes against FR141 (2) and the build prompt's "work on no other milestone", and it costs up to 6 hours before the loop stops with the wrong reason.

Suggested correction:
In planFix, accept the stop only when `typeof j.stop === "string" && j.stop.trim() !== ""`, and otherwise return not finished ("fix-plan.json is not valid"). In the core, make the checks match each other: throw fix-needs-test-change when `plan.stop !== undefined`, and never call buildAndReview with an empty milestone (treat it as not finished or as a stop). Add a driver test for `{"milestone": null, "stop": ""}` (no build session spawned) and a core test for a plan result that is finished but has neither a milestone nor a stop.

### N2
Severity:
IMPORTANT

Problem:
The routine still says every session "commit[s] only on the branch that is checked out now". The F3 correction changed the build and review prompts so that those sessions may create and switch to the milestone's own work branch (`git checkout -b m<n>-<slug>`) and commit there. The routine's rules section now describes what unattended sessions may do with branches wrongly. That rule is exactly the security-relevant behaviour this correction changed.

Evidence:
.harness/e2e/routine.md:257-258; server/scripts/e2e-driver-sessions.ts:120-126 (commonRules with ownBranch) and :215 (implementPrompt passes true).

Why it matters:
The routine is the owner's and later readers' description of the unattended loop (M63zs-AC4, FR141). After the first real build round, the loop will be on a branch the routine says sessions never create. Anyone checking the sessions against the routine would see a violation that is really allowed, or would trust a limit that no longer holds.

Suggested correction:
Split the rule at routine.md:257-258. Diagnose and plan-fix sessions commit only on the branch checked out now. Build and review sessions may create and switch to the milestone's own work branch as the implement skill directs, and commit only there. All sessions: never main or master, never push, never merge. Optionally add one sentence to (4) step 2 saying the loop may continue on that branch afterwards (the driver's branch check refuses only main).

### O-a
Severity:
OPTIONAL

Problem:
On a driver error that happens before the loop's first run (for example a features file that is not JSON), endRoundLog appends "Loop ended (last entry only): driver error ..." to the last entry of an earlier, already-ended loop. The routine's stop list also does not mention the driver-error alert added for F4.

Evidence:
server/scripts/e2e-driver.ts:528-532; server/scripts/e2e-round-log.ts:180-186; .harness/e2e/routine.md:232-250. The F4 driver test does not assert anything about the round log (also recorded as a verifier follow-up in milestones.md).

Why it matters:
It labels an earlier loop's entry with a later, unrelated error, and the routine does not list one of the ways the loop stops.

Suggested correction:
Call endRoundLog on the error path only once runLoop has started (for example, keep a flag that is set once the first step begins). Add "the driver itself hits an unexpected error (alert: 'unexpected problem in the driver itself')" to the routine's stop list. Optionally assert the round-log result in the F4 driver test.
