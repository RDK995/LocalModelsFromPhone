## M63zzzzzzx — The end-to-end runner counts a job that ended as already done by earlier work as a good ending, checked against the server's record and the feature's last check run

Status: DONE

### Outcome

FR260 (AC259). Fix loop round 3's fix (FR137 steps 3 and 4). Run 2026-11-20T19-21-09-914Z-nzyjhw, diagnosis `.harness/evidence/e2e/2026-11-20T19-21-09-914Z-nzyjhw/diagnosis.md`, the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. The feature reached done with its last check run 3 of 3 passing, but job 2 ended already done by earlier work (FR216) and the runner's finish step (server/scripts/e2e-runner.ts finish()) only accepts outcome "approved", so the run was marked FAIL. After this milestone an already-done job verified against the server's record is accepted, the pass stays strict elsewhere, and the already-done jobs are named in the pass reason.

Owns: FR260. Traces to: FR260, AC259, FR216, FR137, FR136, FR225, FR150. Depends on: M63zzzzzzw.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzzx.md` — RECORDED — 3/130 files attributed; component C9; 1 edge; 2 claim mismatches (C16 claimed but not in diff; C9 present but not claimed)

### Acceptance Criteria

- [x] **M63zzzzzzx-AC1**: Already done accepted when the server's record agrees: in the runner's finish(), a feature job entry with outcome "already_done" is accepted when its job (GET /v1/jobs/<id>) has an already_done event, an empty sign_off, no "approve" decision and state "approved"; an entry whose job lacks the already_done event (or has a sign-off) fails the run with a plain reason naming the job and what is missing (AC259, FR260 (1)).
- [x] **M63zzzzzzx-AC2**: Strict elsewhere: when any entry is already_done, at least one entry must be approved and the feature's latest check run (highest after_job) must exist and pass every check, else the run fails with a plain reason; skipped jobs, a job-count mismatch and outcomes stuck / not_agreed / thrown_away / none still fail as today; with no already_done entry finish() behaves exactly as today with the same pass reason text (AC259, FR260 (2)).
- [x] **M63zzzzzzx-AC3**: Visible: a pass with already-done jobs has a reason naming each already-done job and the last check run's pass count (for example "... 2 approved, 1 already done by earlier work (job <id>), and the last check run passed 3 of 3"), and report.md's Summary carries it; the FR225 helped-answers rule still turns a pass into a fail (AC259, FR260 (3)).
- [x] **M63zzzzzzx-AC4**: Tests: a new focused runner test file (fake server, like the existing runner tests) covers [approved, already_done, approved] with a 3 of 3 last check run passing and naming the already-done job; the same feature with a failing last check run failing; an already_done entry whose job has no already_done event failing; a feature with only already_done entries failing (AC259, FR260 (4)).
- [x] **M63zzzzzzx-AC5**: Git diff of existing test files from Baseline is empty (no existing test or assertion changes, including the exact reason "the feature is done with all 1 planned jobs approved"); no prompt, reply schema, server route or FR216 behaviour changed; no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused runner test groups pass with counts recorded (AC259).

### Baseline

54105996f41760548b30d53f4129f39dea4897b4 on m63zzzzzzx-already-done-accepted

### Evidence

- T1 — runner finish() accepts verified already_done jobs + new test file (AC1-AC5)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 546f868d. Packet `.harness/tasks/M63zzzzzzx-T1.md`; worker log `.harness/evidence/M63zzzzzzx-T1-worker.log`; verifier log `.harness/evidence/M63zzzzzzx-T1-verifier.log`. server/scripts/e2e-runner.ts: helper alreadyDoneProblem + finish() (already_done entry needs already_done event, no sign_off, no approve decision, state approved; then at least one approved and latest check run passed === total > 0; pass reason "the feature is done with N approved, M already done by earlier work (job <id>...), and the last check run passed P of T"; no-already_done path and reason unchanged). New server/scripts/e2e-runner-already-done.test.ts cases (a)-(e). Red: all 5 failed before the change (generic "job j2 is already_done"). Verifier: new file 5 pass/0 fail exit 0; runner group 1 (8 files) 54 pass/0 fail exit 0; runner group 2 (8 files) 27 pass/2 fail exit 1; planReplay+redReplay 16 pass/0 fail; typecheck exit 0; `git diff 54105996 --stat -- '*.test.ts'` empty; Tests Weakened NO.
- Group 2's 2 failures (scripts/e2e-runner-busy.test.ts, both M63zk-AC4 cases: feature paused at the checks fix-up "Pick steps only from the check menu list") are pre-existing: the verifier ran the same file in a detached worktree at Baseline 54105996 and got the same 2 failures with the same message; the failure path returns before finish() (finish() is only called when feature.state is done). Accepted as not caused by this milestone; see Follow-ups.
- Untracked server/scripts/e2e-runner-package.test.ts (mtime 2026-11-07) predates this milestone; not committed, not attributed.

### Validation

- `cd server && bun test scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-stand-in.test.ts scripts/e2e-runner-warnings.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-offlimits.test.ts`
- `cd server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner-job-question-text.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-runner-resume-holders.test.ts scripts/e2e-runner-features.test.ts`
- `cd server && bun test scripts/e2e-runner-already-done.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (reason IMPLEMENTATION_DIFF_MID_ONLY), diff 54105996..cc7e7e35; AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (untested finish() paths, already in Follow-ups); log `.harness/evidence/M63zzzzzzx-review.log`. Reviewer did not itself re-check the 2 e2e-runner-busy.test.ts failures at Baseline (verifier did).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-20 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-20T19-21-09-914Z-nzyjhw, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); the whole proposed fix as one milestone (one or two tasks: finish() change, then the new test file).
- Existing test assertions: none to change. Any existing test changing, or any expect line changing, is a stop for the owner.
- Interpretation (recorded): the extra strictness (one approved job, last check run all passing) applies only when an already-done job is present, so existing runs and their pass reason are unchanged; "no commit of its own" is read as an empty sign_off and no owner approve decision (the server's FR216 ending sets neither); the diagnosis's optional planner hardening is not planned.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- scripts/e2e-runner-busy.test.ts: 2 of 4 tests (M63zk-AC4 pair) fail at Baseline 54105996 and after, the fake feature pausing at the checks fix-up ("Pick steps only from the check menu list in the request"); likely from the M63zzzzzzw check-menu rules; not in this milestone's scope — needs its own look. The e2e-busy-dead case also failed at baseline in the verifier's worktree run.
- Not tested by the new file (code paths present): already_done entry with an approve decision, with state not approved, no check run at all, total 0, two or more already-done ids in the reason.
