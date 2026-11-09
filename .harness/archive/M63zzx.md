## M63zzx — The runner's own tests pass again: the 7 runner tests that already failed before M63zzw pass, with no test's assertions loosened

Status: DONE

### Outcome

Repair milestone planned 2026-11-08 by owner decision on M63zzw ("Ship fix, repair later (Recommended)" - "Count this fix as done if it adds no new failures. Review it now, then plan a separate small job to fix the 7 old tests."; recorded verbatim in M63zzw's Owner decision and state.json M63zzw.escalation.owner_decision). Traces to FR168 (3) and AC167 (e) (existing tests' assertions unchanged; focused tests pass); owns no new FR. The 7 tests, verified failing at 86aa82ca (before M63zzw) and at M63zzw's HEAD (.harness/evidence/M63zzw-T2-baseline-verifier.log): e2e-runner.test.ts: M63zj-AC1/AC2/AC3 from the command line (feature paused: 'The checks fix-up (feature checks for job 1) did not fit the expected form 3 times'), M63zj-AC3 run folder report (Result FAIL); e2e-runner-failures.test.ts: M63zk-AC1 stuck job (feature.jobs[0] undefined), M63zk-AC1 stopped job (120 s timeout, ConnectionRefused 127.0.0.1:65000), M63zk-AC2 stall, M63zk-AC2 refused route (the 401 test at :295, 'could not reach the server'), plan guard M63zk-AC2 (ConnectionRefused). Candidate cause, unverified: the check-menu changes in M63zzu/M63zzv, which the runner tests' stub model does not answer in the expected form; the ConnectionRefused on 127.0.0.1:65000 is the tests' own stub server, not the owner's server. Approach: find each failure's actual cause first (bisect from a commit where the files passed), then fix the test-loop code or the tests' stub fixtures (stub model replies, stub server setup) so the existing assertions hold. No existing expect line may change or be removed; if a fix needs one to change, that is a stop for the owner (a class-level OK for same-kind breakages may be offered). Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched and the fix-loop driver is not started. Signals: none expected (test-loop code and test fixtures under server/scripts/; one outcome); re-check at pick-up once the cause is known.

Owns: none. Traces to: FR168 (3), AC167 (e), owner decision 2026-11-08 on M63zzw.

### Architecture

C16

### As-Built

.harness/as-built/M63zzx.md — RECORDED; 3 of 9 files attributed; components C9 (context: C4, C11); 2 edges; 2 claim mismatches: C16 claimed but no file under server/src/ changed; C9 observed but not claimed

### Acceptance Criteria

- [x] **M63zzx-AC1**: In server/scripts/e2e-runner.test.ts, M63zj-AC1/AC2/AC3 from the command line and M63zj-AC3 run folder report pass, and the file has 0 failing tests (FR168 (3), AC167 (e)).
- [x] **M63zzx-AC2**: In server/scripts/e2e-runner-failures.test.ts, M63zk-AC1 stuck job, M63zk-AC1 stopped job, M63zk-AC2 stall, M63zk-AC2 refused route and plan guard M63zk-AC2 pass, and the file has 0 failing tests (FR168 (3), AC167 (e)).
- [x] **M63zzx-AC3**: The cause of each of the 7 failures is recorded in Evidence with the commit that introduced it, and the fix is in test-loop code or the tests' stub fixtures, not in loosened assertions (FR168 (3)).
- [x] **M63zzx-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (e2e-runner-leftover.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts, e2e-driver-leftover.test.ts, e2e-driver.test.ts, e2e-driver-core.test.ts, plus the test file of any other production file changed, in foreground groups) pass with 0 failures and counts recorded (AC167 (e), FR168 (3)).

### Baseline

adff7097073d415d529fb7cb37e1910c22e71071 on m63zzx-runner-tests-pass-again

### Evidence

- Tasks: T0 archive M63zzn detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 3708 -> 3665 lines), 3893f3d3.
- M63zzx-AC3 (causes): .harness/evidence/M63zzx/causes.md. All 7 failures come from 9872f3f3 "M63zzr T3: main() switches the check menu on" (server/src/index.ts mainJobsOptions sets checkMenu: true; server/src/jobs/checkMenu.ts ~:662 rejects then:[{new_step}] checks; proposal reply shape became feature,scenarios,not_checked). Parent 16d8c970 passes both files 8/8. The planning hypothesis (M63zzu/M63zzv) was wrong. e2e-runner.test.ts: command-line test = that cause; run folder report = reads the command-line run's report (no cause of its own). e2e-runner-failures.test.ts: stuck job = that cause (no job, feature.jobs[0] undefined); stopped job = that cause plus a hold on a `files` model call a menu job never makes -> 120 s timeout kills the shared test server; stall, refused route, plan guard pass alone and failed only from that cascade (127.0.0.1:65000 was the test server's own port). Untracked server/scripts/e2e-runner-package.test.ts cannot affect these tests (own Bun.serve port 0 and mkdtemp folder). T1 verifier .harness/evidence/M63zzx-T1-verifier.log: 16d8c970 passes both files 8/8; its child 9872f3f3 fails the same 2 runner tests and 5 failures-file tests; a fresh worktree at 3893f3d3 fails the same 5; mechanism index.ts:133 confirmed. Its one main-tree 8/8 at 3893f3d3 came from T2 editing that file concurrently (orchestrator judgement), not a different cause.
- M63zzx-AC2 (MET): .harness/evidence/M63zzx-T2-verifier.log - `cd server && bun test scripts/e2e-runner-failures.test.ts && bun run typecheck` exit 0, 8 pass 0 fail, 6.52 s; diff grep for expect lines empty; expect( lines 34 before and after; fixture-only (menu check like MENU_CHECK, not_checked proposal key, hold at kind === "tasks"). Commit 8c58cd35.
- M63zzx-AC1 (NOT MET, blocked): .harness/evidence/M63zzx-T3-verifier.log - menu-form stub gives 7 pass / 1 fail in e2e-runner.test.ts (run folder report now passes); the command-line test fails at :158 `expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(2); // the first checks, then the FR131 rewrite` (received 1), and :180 `expect(last?.n).toBe(2);` is expected to fail next (not reached). Partial fixture patch saved, not committed: .harness/evidence/M63zzx/T3-partial.patch (file restored to 8c58cd35).
- Tasks: T1 bisect (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier FAIL on wording, judged accepted (core claim reproduced). T2 failures-file fixtures (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS, 8c58cd35. T3 runner-file fixtures (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 BLOCKED (requirement conflict, not capability: ladder not climbed), verifier FAIL on the 0-fail criterion with the worker's account confirmed.

- M63zzx-AC1 (MET after owner decision): .harness/evidence/M63zzx-T3b-verifier.log - `cd server && bun test scripts/e2e-runner.test.ts && bun run typecheck` exit 0, 8 pass 0 fail; saved fixture patch applied plus the two owner-approved expect lines 2 -> 1. Commit deb60992.
- M63zzx-AC3: fixes are stub fixtures only (8c58cd35, deb60992); no production file changed. The only assertion change is the two owner-approved lines below.
- M63zzx-AC4: .harness/evidence/M63zzx-AC4-focused.log - runner group (e2e-runner-leftover, e2e-runner, e2e-runner-failures) 18 pass 0 fail 12.98 s; driver group (e2e-driver-leftover, e2e-driver, e2e-driver-core) 118 pass 0 fail 38.32 s; typecheck exit 0; foreground, no full suite. Expect-line diff from Baseline: e2e-runner-failures.test.ts none; e2e-runner.test.ts exactly :158 approve count toBe(2) -> toBe(1) and :180 last?.n toBe(2) -> toBe(1). These two lines are the owner-approved exception to AC4's 'no changed expect line' (Owner decision 2026-11-08 under Escalation); no other expect line changed.
- Tasks: T3b apply saved patch + two approved edits (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS, verifier PASS, deb60992.
### Escalation

Problem:
The command-line test in server/scripts/e2e-runner.test.ts cannot pass with stub-fixture changes alone. Two of its expect lines (:158 approve count toBe(2), :180 last?.n toBe(2)) assert the FR131 rewrite: a second approval after the job runs out of step definitions. Since 9872f3f3 (M63zzr T3) the server always runs with the check menu on, and a menu job has no step definitions, so that send-back cannot happen.

Requirement/milestone affected:
M63zzx-AC1 and M63zzx-AC4 (no changed expect line); FR168 (3), AC167 (e).

Attempts made:
1. T1 bisect: all 7 failures introduced by 9872f3f3; 16d8c970 passes both files 8/8.
2. T2: e2e-runner-failures.test.ts fixed by fixtures only, 8/8, committed 8c58cd35.
3. T3: menu-form stubs give 7/8. Five routes to a genuine second approval tried and ruled out: mislabel send-back (put-in check binding forces two scenarios, plan rejected 3 times); FR130 review send-back then mislabel (two names, not one); mislabel then FR130 (openUntestableSendBack returns null after the first approval); a failing Given/When (the menu's steps cannot fail there); FR139 removal (job's own scenarios only).
4. No existing switch turns the menu off for the test server: server/src/index.ts:133 hardcodes checkMenu: true; server/scripts/test-server.ts passes no such key (verifier confirmed).

Remaining issue:
Lines 158 and 180 (and their comments at ~:158 and ~:174) describe pre-menu behaviour that the product no longer has.

Recommended decision:
Owner OK to change those two lines from 2 to 1, so the test checks what a menu job does (one approval; the approved proposal is number 1, still named "Shout loudly at Ann", line 181 unchanged). This fits the 2026-11-08 standing rule for tests of behaviour a requirement replaced, recorded in follow_ups. Alternative: allow a small production test switch to run that one test with the menu off (more code, keeps testing a path the product no longer uses).

Owner decision:
2026-11-08, in chat via a question from the implement session. Question: "Six of the seven broken runner tests are fixed now. The last one checks that a job gets approved twice ... Since the check menu was switched on for every job, jobs pick from a fixed menu and never run out, so the second approval can't happen any more. ... What should I do?" Options: "Change the test (Recommended)" (two numbers go from 2 to 1 so the test checks one approval, which fits the 8 Nov rule about tests of replaced behaviour); "Add a test-only switch"; "Leave it for now". Owner chose: "Change the test (Recommended)". Status BLOCKED -> IN_PROGRESS; T3 resumed as T3b.

### Validation

- `cd server && bun test scripts/e2e-runner-leftover.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts` 18/0; `cd server && bun test scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts` 118/0; `cd server && bun run typecheck` 0. Artifact .harness/evidence/M63zzx-AC4-focused.log.

### Review

- Cycle 1 (2026-11-08): PASS — reviewer tier Mid, model sonnet, reason REVIEW_FLOOR; diff adff7097..f81adb5c. AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS (graded under the owner decision of 2026-11-08: only e2e-runner.test.ts:158 and :180 expect lines changed, 2->1). Reviewer re-ran runner group 18 pass 0 fail, typecheck exit 0, driver group 117/1 then 118/0 (flaky timing test outside the diff). Findings 0/0/0. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Owner-approved expect-line changes (2026-11-08, "Change the test (Recommended)"; standing rule for tests of replaced behaviour), commit deb60992: server/scripts/e2e-runner.test.ts:158 old `expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(2); // the first checks, then the FR131 rewrite` new `expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(1); // one approval: a check menu job never runs out of steps (FR164), so there is no FR131 rewrite`; server/scripts/e2e-runner.test.ts:180 old `expect(last?.n).toBe(2);` new `expect(last?.n).toBe(1);`.
- Environment (T1 verifier 2026-11-08): a test server from an earlier session (pid 3933, `bun src/index.ts` in the main tree's server dir, started 19:56) still listens on 127.0.0.1:7799 and logs job-model calls. Not stopped; owner to decide.
- Side finding (T3): openUntestableSendBack (server/src/jobs/jobs.ts ~:382-393) returns null once any proposal is approved, so the FR130 send-back is reachable only before the first approval. Out of scope.
- Planned 2026-11-08 from the owner decision on M63zzw ("Ship fix, repair later"); 4 criteria; signals none expected; one outcome. Implement nothing until picked up.
- Reviewer (2026-11-08) saw one flaky driver test: 'a session past its (short) time limit is killed and not finished' failed once (413 ms timing), passed on re-run; files untouched by M63zzx. Not fixed here.
