# M63zs review, cycle 1

Verdict: CHANGES REQUIRED
Diff reviewed: `git diff 6ae38778412eca57077d708977a80c8ca1fcdf53 46cd55cd` (whole milestone), branch m63zs-loop-driver.
Scope: SUBSTANTIVE (code, tests and an architecture record).

## Validation (re-run by the reviewer at 46cd55cd)

- Focused tests (7 e2e-* files under server/scripts): 134 pass, 0 fail, 703 expect() calls, exit 0.
- Strict tsc over the driver files (the milestone's command): exit 0, no output.
- `cd server && bun run typecheck`: exit 0.
- Full log: .harness/evidence/M63zs-review.log. The whole suite was not run: the owner's standing rule (2026-10-18), passed on by the caller, is focused tests only per milestone.
- No real alert was sent, nothing went to 127.0.0.1:7789, and ~/.config/harness-e2e/alert.json was not read.

## Acceptance criteria

Acceptance Criterion: M63zs-AC1. One documented command starts the driver in the background; the practice run shows it survives the starting shell exiting, keeps the Mac awake, and runs the steps in FR137's order with each judgement step as its own fresh process.
Implementation Evidence: server/scripts/e2e-driver.ts start (441-466: detached spawn, unref, pid file), run (475: `caffeinate -i -s -w <pid>`), runChild (161-201: one spawned process per step); e2e-driver-core.ts:195-247 (order); routine .harness/e2e/routine.md "Who runs this: the driver" (documented command).
Test Evidence: e2e-driver-practice.test.ts:72 (shell exited while the driver was alive, caffeinate seen, judgement pids equal judgement steps, no 7789); e2e-driver.test.ts:331 (start/status/stop, caffeinate line), :254 (a fresh pid for each judgement step); .harness/evidence/e2e/practice/summary.md. Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zs-AC2. In the practice run a pass goes on to the next feature, and a fail goes through diagnose, amend, plan, build, review, test-server restart with move-aside, and the re-run, each recorded in a practice round log.
Implementation Evidence: e2e-driver-core.ts:207-247; e2e-driver.ts restart (344-361, move-aside); e2e-round-log.ts appendStepNote/endRoundLog.
Test Evidence: e2e-driver-core.test.ts:95, :124; e2e-driver.test.ts:272; practice "full" scenario (run:pass > run:fail > diagnose > plan-fix > build > review > restart > run:pass x3 > end); .harness/evidence/e2e/practice/full/round-log.md Run 2 lists each step.
Result: PASS

Acceptance Criterion: M63zs-AC3. The practice run stops at a planted no-fix diagnosis and at a planted step that fails twice; each stop sends the alert with a plain-words reason; the stop command ends a running loop cleanly with the round log kept.
Implementation Evidence: e2e-driver-core.ts:238 (no-fix), :170 (failed-twice), :161 (stop-requested), finish() :250-260 (ends the log, one alert); e2e-driver.ts stop (531-550).
Test Evidence: practice no-fix, failed-twice and stop-command scenarios (one alert each, "driver stopped", "Loop ended" in the round log); e2e-driver-core.test.ts:161, :199, :234, :241. The planted cases pass; F1 and F2 are FR141 gaps outside them.
Result: PASS

Acceptance Criterion: M63zs-AC4. One real alert sent by the driver's alert sender is recorded as reaching the owner's phone, and the routine describes the driver-run loop with every judgement step's session given only its own inputs.
Implementation Evidence: server/scripts/e2e-alert.ts (unchanged since the send commit e15e0fe4); .harness/e2e/routine.md (2)-(4).
Test Evidence: .harness/evidence/e2e/driver/alert-test-send.md Send 3 (`HTTP 200, id xfWFFAPbhRvy`) and the recorded owner receipt (ARRIVED, text pasted back); .harness/e2e/driver-alert.md; e2e-alert.test.ts (16 tests); e2e-driver-sessions.test.ts:167, :245.
Result: PASS

Acceptance Criterion: M63zs-AC5. Sessions are started without push rights and refuse main; the practice run sent nothing to 127.0.0.1:7789; server typecheck and the focused tests pass with counts recorded.
Implementation Evidence: e2e-driver-sessions.ts:59-99 (SESSION_DENY_RULES), :120-135 (prompt rules), :263-268 (refuseMain); e2e-driver-core.ts:162-163 (branch check before every attempt).
Test Evidence: e2e-driver-sessions.test.ts:63, :102, :108, :116, :271-284; e2e-driver.test.ts:292 (refused on main), :173 (no 7789 with no real url); practice has7789 false in all four scenarios; counts above.
Result: PASS

## Findings

### F1
Severity:
IMPORTANT

Problem:
If the stop command lands while a step is on its second (retry) attempt, the loop reports "failed-twice", not "stop-requested". In runLoop's attempt(), stopRequested() is only checked before each attempt. When the driver's SIGTERM handler kills the attempt-2 child, fn() returns not finished, the loop ends, and StopSignal("failed-twice") is thrown. The owner gets "One step failed to finish twice in a row ... Do you want me to try again?" instead of "I stopped the loop as you asked", and outcome.json says failed-twice.

Evidence:
server/scripts/e2e-driver-core.ts:158-171 (attempt); server/scripts/e2e-driver.ts:487-493 (onStop kills the current child). No test covers a stop during attempt 2: e2e-driver-core.test.ts:234 and :241 cover a stop between steps and before a retry only.

Why it matters:
FR141 (5) and (4): the stop command must end the loop cleanly, and the alert must say what happened. On this path the owner gets the wrong reason and the wrong question.

Suggested correction:
In attempt(), when fn() returns not finished, check deps.stopRequested() and throw StopSignal("stop-requested", ...) before counting it as a failure. Add a core test where stopRequested turns true during attempt 2's fn().

### F2
Severity:
IMPORTANT

Problem:
Two FR137 stops send the owner an alert with the wrong plain-words reason.
(a) The plan-fix stop, for a fix that needs an existing test's assertions changed (fix-plan.json `{"milestone": null, "stop": ...}`), has no stop kind of its own. The step is returned not finished, the second attempt is cut short from planStops, and the core throws "failed-twice". The alert then says "One step failed to finish twice in a row (planning the fix). I stopped rather than try a third time ... Do you want me to try again?", although the step ran once and stopped on purpose. The real reason survives only as a clipped "Last note".
(b) The "real-server-busy" alert says "fixing it needs a change to your real server, which is in use right now". FR137's stop is a diagnosis saying the failed run stalled because the owner's real server was busy. No change to the real server is proposed.

Evidence:
server/scripts/e2e-driver.ts:28-30 and :324-339 (the plan-fix stop is mapped to not finished); server/scripts/e2e-driver-core.ts:57-66 (no stop kind for it), :125-126 (real-server-busy text), :129-130 (failed-twice text); .harness/e2e/routine.md (3).4 records the wrong label as a known gap.

Why it matters:
FR141 (3) and (4): every FR137 stop sends an alert that says what happened and what the owner is asked to decide. Writing the limitation into the code and the routine does not amend FR141. At a stop where FR137 needs the owner to decide about changing a test, the owner is asked the wrong question ("try again?").

Suggested correction:
Add a StopKind such as "fix-needs-test-change": planFix returns, for example, `{ finished: true, stop: reason }`, and the core throws that StopSignal. Give it its own alert text: a fix would need a test's checks changed, and should that be allowed? Reword the real-server-busy text: the run stalled because the real server was busy; when should it re-run? Add core tests for both texts, and a driver test showing the plan-fix stop reaches the new kind.

### F3
Severity:
IMPORTANT

Problem:
The build/review session prompt contradicts the implement skill it calls. commonRules tells every session "Work only in this repository, on the branch that is checked out now" and "Commit only on the branch that is checked out now". The harness orchestrator, when it opens a milestone's first implementation phase, must "Create the milestone branch and switch to it — `git checkout -b m<n>-<slug>`". So an unattended build session gets two instructions that cannot both be followed, on its first action. The fake claude in the practice run cannot show this.

Evidence:
server/scripts/e2e-driver-sessions.ts:122 and :128 (commonRules), used by implementPrompt :195-215; /Users/ryankenny/Tools/AgenticCodingHarness/agents/orchestrator.md:505-516; /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/SKILL.md:375-378.

Why it matters:
FR141 (2) and (7): the driver's first real job (M63zt, building M63zr) is exactly a build session. Whichever instruction wins, the session either breaks its prompt, breaks the harness's branch rule, or escalates BLOCKED. The first real round may then stop or go off course for a reason the practice run cannot reveal.

Suggested correction:
Make the rule explicit for build and review: the session may create and switch to the milestone's own work branch as the implement skill directs (never main or master; branchCheck already refuses main), and commits only on that branch. Keep "the branch checked out now" for diagnose and plan-fix. Add a sessions test asserting the build prompt allows the skill's milestone branch and still forbids main. Alternative, if the owner wants one branch for the whole loop: tell the build session to use the current branch as the milestone branch, and say so in the routine.

### F4
Severity:
IMPORTANT

Problem:
When the driver stops on an unexpected error, nobody is told. This covers anything runLoop rethrows that is not a StopSignal: a throwing fs call in a step (writeFileSync of current-step.json, readdirSync of the evidence folder), an unreadable or malformed features file, or `--start-at build` without --milestone/--feature. run() only logs "driver failed", writes outcome.json `{kind: "driver-error"}` and exits 1. No alert is sent, and the round log is not ended.

Evidence:
server/scripts/e2e-driver.ts:522-528 (the catch path has no sendAlert); server/scripts/e2e-driver-core.ts:262-267 (errors that are not StopSignals are rethrown without finish()). No test covers the driver-error path.

Why it matters:
FR141 (4): "When it stops for any reason ... a short plain-words alert goes to the owner's phone." The loop runs unattended for hours. After a silent crash the owner waits for an alert that never comes.

Suggested correction:
In run()'s catch, send one plain-words alert through the same sendAlert / --alert-to-file path (for example: "The test loop stopped because of an unexpected problem in the driver itself. Last note: <clipped reason>. Can you take a look?"), and try endRoundLog. Guard both. Add a driver test that forces an error (a features file that is not JSON, or --start-at build without --milestone) and checks the alert-file line and the driver-error outcome.

### F5
Severity:
IMPORTANT

Problem:
The architecture has drifted and the drift is not recorded. The milestone is assigned to C9 (Mac ops tooling: token, LaunchAgents, Tailscale Serve, pf anchor, C13/C14 installs). The diff adds two things that neither C9's agreed responsibility nor the architecture's boundaries describe, and neither is recorded under ## Deviations or in Requirement Coverage:
(1) an unattended loop driver that starts headless `claude` sessions with `--permission-mode bypassPermissions` in this repository. This is a new trust boundary: the sessions edit and commit on their own, limited only by text deny rules and prompts.
(2) a new outbound dependency on a public third-party service, ntfy (an HTTPS POST of the alert text to `<ntfy_server>/<secret topic>`), with its config held in ~/.config/harness-e2e/alert.json.
The precedent for e2e tooling in server/scripts in the C9 role (D-M63zi-1, FR134) was recorded as a deviation with its boundaries. FR141 has no such record.

Evidence:
.harness/architecture.md:139-148 (C9), :384 onward (## Deviations has no FR141, driver or ntfy entry; `grep -n "FR141\|ntfy" .harness/architecture.md` returns nothing), :739-743 (the D-M63zi-1 precedent); server/scripts/e2e-driver-sessions.ts:11-29 and :231-260; server/scripts/e2e-alert.ts:1-17 and :61-81.

Why it matters:
Checklist item 11: the architecture no longer describes the system. The permission boundary of the unattended sessions and the external alert channel are exactly the decisions a later reader needs on record.

Suggested correction:
Record the deviation. That is the recommended fix: the code matches the owner's FR141 choices and the owner's 2026-11-07 switch to ntfy, so making the code "conform" would be wrong. Add a D-M63zs-1 entry saying: the driver lives in server/scripts in the C9 role; sessions run with bypassPermissions plus SESSION_DENY_RULES and the prompt rules, within their stated limits; they never push, never touch main and never restart the real server; alerts go by HTTPS POST to ntfy, with the topic kept only in ~/.config/harness-e2e/alert.json. Add FR141 -> C9 to Requirement Coverage.

### O1
Severity:
OPTIONAL

Problem:
The session-limit alert says "(<n> rounds so far)", but n is the number of build/review sessions on one milestone.

Evidence:
server/scripts/e2e-driver-core.ts:135-136 with :181-184 (round: sessions).

Why it matters:
It puts a misleading number in an owner alert.

Suggested correction:
Add a `sessions` field to AlertDetail and say "(<n> working sessions)".

### O2
Severity:
OPTIONAL

Problem:
The round-log sink always writes Run folder as `.harness/evidence/e2e/<runId>/`, ignoring --evidence-dir, while the run step and the diagnosis use cfg.evidenceDir.

Evidence:
server/scripts/e2e-driver.ts:116 vs :209-212; .harness/evidence/e2e/practice/full/round-log.md Run 2 (Run folder `.harness/evidence/e2e/...` next to Diagnosis `runs/...`).

Why it matters:
The round log shows the wrong path whenever the evidence folder is overridden.

Suggested correction:
Pass runFolderOf (or cfg.evidenceDir) into makeRoundLogSink.

### O3
Severity:
OPTIONAL

Problem:
The end condition counts passes in a row but does not check that they ran on the same code commit (FR138), although each run's codeCommit is captured.

Evidence:
server/scripts/e2e-driver-core.ts:225-229.

Why it matters:
A commit from outside the loop during a pass streak (for example the owner committing) would end the loop on mixed commits.

Suggested correction:
Reset the streak to 1 when run.codeCommit differs from the previous pass's commit, and add a core test.
