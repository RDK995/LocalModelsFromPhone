## M63zv — When a test feature fails the owner's phone gets a short plain update on the problem, and another on the fix once it is planned, and the loop carries on without waiting

Status: DONE

### Outcome

FR142 (4)-(5) (AC140, updates part); amends FR141 (4)'s phone-only-at-stops rule. Second part of the FR142/AC140 split (see M63zu). After a test feature fails and its diagnosis is written, the driver sends an information-only phone update (a few plain sentences: what went wrong, likely cause); after the fix is planned, a second (what will change, what it should solve). Neither pauses the loop or asks a question; full detail stays in the round log; an update that fails to send is noted in the round log and does not stop the loop. Uses M63zs's existing alert channel (ntfy). Where the plain sentences come from (the diagnosis and the planned milestone written by the judgement sessions) is settled at task planning. Signals: none for this part (one subsystem C9: the driver core, alert sender and their tests; about 2-3 production files; 2-3 worker tasks; one outcome). Proven by the driver's practice run with fake steps; no live run. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). Starts after M63zu is DONE.

Owns: none (FR142 owned by M63zu; this part delivers FR142 (4)-(5)). Traces to: FR142, AC140, FR141, FR137.

### Architecture

C9

### As-Built

- RECORDED: .harness/as-built/M63zv.md — C9, 2 edges, 11 of 14 files attributed; 1 claim mismatch (C9 Location names ops/, changed files are under server/scripts/, matched via D-M63zs-1 as in M63zu)

### Acceptance Criteria

- [x] **M63zv-AC1**: Through the driver's practice run with fake steps: a planted test-feature fail whose diagnosis is written sends one information-only phone update of a few plain sentences on what went wrong and the likely cause, and the loop carries on to the next step without waiting (AC140, FR142 (4)).
- [x] **M63zv-AC2**: In the same practice run, when the fix is planned the phone gets a second information-only update of a few plain sentences on what will change and what it should solve; neither update asks a question or pauses the loop, and the full detail stays in the round log (AC140, FR142 (5)).
- [x] **M63zv-AC3**: With a fake sender that fails, a problem or fix update that cannot be sent is noted in the round log and the loop carries on (FR142, Edge Cases).
- [x] **M63zv-AC4**: Nothing is pushed, main is untouched, and the owner's real server (127.0.0.1:7789) gets GET requests only; server typecheck and the milestone's focused tests pass with counts recorded (AC140, FR141 (2)).

### Baseline

91dbb1593971def838e365d9c0b8d6b73502bd85 on m63zv-problem-fix-updates

### Evidence

Phase 1 (implementation), in progress; handed off after T2 (turn budget). Baseline 91dbb159 on m63zv-problem-fix-updates (tree clean apart from the owner's untracked reports/ and research_notes/, left alone). At phase open archived settled M63zs to .harness/archive/M63zs.md (milestones.md 3497 -> 3334 lines: 173-line section replaced by a 10-line stub; archive file 172 lines, trailing blank dropped).
Design (settled at task planning): the diagnose session writes a plain `phone_update` in diagnosis.json and the plan-fix session one in fix-plan.json; the driver reads them into DiagnoseResult/PlanFixResult `update`; the core sends the problem update after the diagnosis is recorded (before the no-fix/busy/round-limit stops) and the fix update after the milestone is recorded (before build), with plain fallbacks; sent via the same alert channel (sendAlert) as stop alerts; each outcome noted on the run's round-log entry as `- Phone update (problem|fix): sent: <text>` / `not sent: <detail>`; a failed send or note never throws or stops the loop.
- T1 — core updates + round-log note   Mid, attempt 3, PASS (.harness/evidence/M63zv-T1-verifier.log: 48 pass 0 fail, strict tsc clean). Commit 26dcf4a7.
- T2 — driver wiring, prompts, fixture   Mid attempt 3 FAIL (practice test 3 fails: update lines counted as alerts; practice script outside allowed files, packet omission) -> Top attempt 4, PASS (.harness/evidence/M63zv-T2-verifier.log: 126 pass 0 fail, strict tsc clean incl. practice; practice test unchanged, 5 pass).
- T3 — practice-run proof + safety   Mid, attempt 3, PASS (.harness/evidence/M63zv-T3-verifier.log: 176 pass 0 fail, strict tsc clean, bun run typecheck exit 0). Narrow `--practice-fail-updates` option added to e2e-driver.ts. Commit 38c77cf0.
Criterion evidence (for the reviewer to confirm):
- AC1: .harness/evidence/M63zv/practice/full/alerts.txt line 1 (problem update) and round-log.md Run 2 `- Phone update (problem): sent:`; step order continues past diagnose (practice/summary.md full: PASS); practice test "sends the problem update, then the fix update, then the end alert...".
- AC2: practice/full/alerts.txt lines 2-3 (fix update then end alert, no "?"), round-log.md Run 2 `- Phone update (fix): sent:`; T1 core tests (updates are not steps).
- AC3: practice/update-not-sent/round-log.md Run 2 `- Phone update (problem|fix): not sent: the practice sender was told to fail`; outcome end-condition, same step order as full; practice test "notes both updates as not sent...".
- AC4: .harness/evidence/M63zv/safety.md (main 04bb92b7; origin/main 5f1657d5, local main its ancestor with 0 local-only commits; 7789 grep hits only the report's own "contains 7789: no"; typecheck exit 0); focused tests 176 pass 0 fail (T3 verifier log).
Routing: T1 Mid (ORDINARY_IMPLEMENTATION) PASS at 3; T2 Mid FAIL at 3 -> Top PASS at 4; T3 Mid (NOT_EASILY_VERIFIED) PASS at 3. Highest accepted tier: Top (T2).

### Validation

- Reviewer runs once (owner rule: focused tests plus server typecheck, foreground, no full suite, never contact 127.0.0.1:7789): `cd server && bun test scripts/e2e-driver-practice.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-round-log.test.ts && bun run typecheck`. Last verifier run: exit 0, 176 pass 0 fail (.harness/evidence/M63zv-T3-verifier.log). Artifacts: .harness/evidence/M63zv/practice/, .harness/evidence/M63zv/safety.md.

### Review

- Cycle 1: PASS (tier Top, model opus, reason HIGHEST_TASK_TOP: T2 accepted at Top/opus inside the diff). Diff 91dbb159..f492c2b8, full milestone scope. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 3 OPTIONAL. Reviewer re-ran the 5 focused files: 176 pass 0 fail; bun run typecheck exit 0 (.harness/evidence/M63zv-review.log). Full suite not run (owner rule 2026-10-18).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from FR142/AC140. 4 criteria; shape OK (AC1-AC2 through the driver's practice run).
- T1 verifier observation: deps.log calls inside the core's sendUpdate are not themselves guarded; a throwing log would escape runLoop (real log never throws). The (b) test's toContain("a") is a weak extra check.
- T2: practice isUpdateLine tells updates from stop alerts by wording (fixture 'Practice: ' prefix and the core's two fallback sentences); rewording either needs isUpdateLine changed with it.
- T3: two existing practice-test expectations were extended (not weakened) to include the new "update-not-sent" scenario (scenario-name list and summary-content loop; title "four" -> "five"), forced by the required new scenario.
- T3: older practice evidence .harness/evidence/e2e/practice still shows the four-scenario run; the practice summary heading still says "(M63zs-T5)". Local main is behind origin/main (fast-forwardable); recorded only.
- Review cycle 1 OPTIONAL: "no question" in an update is enforced only by the session prompt; e2e-driver-core.ts sends the session's text as written (cut to 600 chars) even if it contains '?'. A one-line check falling back to the default sentence would close it.
- Review cycle 1 OPTIONAL: e2e-driver-core.test.ts fallback test (b) only checks toContain("a"); should assert the exact fallback wording.
- Review cycle 1 OPTIONAL: the practice-only --practice-fail-updates switch lives in the real driver's command line (e2e-driver.ts); documented, does not affect stop alerts.
