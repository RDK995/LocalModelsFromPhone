## M63zx — The test runner answers a job's package request: yes for the project language's own registry, no for any other, once each, and the run carries on

Status: DONE

### Outcome

FR144 (AC142 test part). Fix loop round 5's fix (FR137 step 4). Diagnosis `.harness/evidence/e2e/2026-11-07T14-58-24-832Z-h0kv01/diagnosis.md`, its proposed fix with the safer registry-only variant. Agreement: owner 2026-11-07 in chat after the loop's 15:29 test-change stop, "Yes, normal source only (Recommended)", then on the full write-up "Yes, write it and plan it (Recommended)". Test tooling only, no app code. Signals: none (one subsystem, the Mac ops / e2e tooling C9: tendJob in server/scripts/e2e-runner.ts around lines 360-375, its report and log writers, the route lists in server/scripts/e2e-runner-failures.test.ts (~line 160-175) and server/scripts/e2e-dry-run.test.ts (~line 46), and new tests beside e2e-runner-failures.test.ts / e2e-runner.test.ts; 1 production file, 2-3 test files; 1-2 worker tasks; one outcome). When a job is waiting_for_you with waiting_for = package, the runner takes the newest package request with no decision and answers it once: POST /v1/jobs/{id}/package/allow when its registry is the project language's own (npm for TypeScript, pypi for Python; the body the route expects is checked in server/src/http/jobRoutes.ts), else POST .../package/refuse; keyed so each request is answered at most once; after a refusal the run carries on. The runner log and report name each package (registry, name, version, reason) and the answer. Any other unhandled wait (library_step, task_question) still fails at once with today's reason. The ONLY changed existing-test assertions are the two route lists moving package/(allow|refuse) from NEVER_ROUTES to the allowed list (owner OK, FR144); any other existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched (GET only). The live re-run of feature (a) as Run 6 (Round 5, the last under FR137's 5-round limit) follows per routine (5), after this run's leftovers (feature 95d502f3, job e2738316) are moved aside and the test server is restarted on this code.

Owns: FR144. Traces to: FR144, AC142, FR135, FR137, AC133.

### Architecture

C9

### As-Built

.harness/as-built/M63zx.md — RECORDED: NEW-e2e-runner observed (C4 context), 5 of 11 files attributed, 1 edge; 2 claim mismatches (C9 claimed but no ops/ file changed, runner recorded as NEW-e2e-runner; untracked e2e-runner-package.test.ts is a byte-identical copy of the committed test).

### Acceptance Criteria

- [x] **M63zx-AC1**: Runner tests with a stubbed server show a job in a TypeScript project waiting for an `npm` package gets exactly one `package/allow` call and the run carries on to its normal end; a request from another registry (for example `pypi` in a TypeScript project) gets exactly one `package/refuse` and the run carries on (AC142, FR144 (1), (3)).
- [x] **M63zx-AC2**: Runner tests show two package requests on one job get one answer each and no request is answered twice; the runner log and the run's report name each package (registry, name, version, reason) and the answer given (AC142, FR144 (2), (4)).
- [x] **M63zx-AC3**: A runner test shows a job waiting for `library_step` still fails the run at once with today's reason (AC142, FR144 (5)).
- [x] **M63zx-AC4**: The only changed existing-test assertions are the route lists in `server/scripts/e2e-runner-failures.test.ts` and `server/scripts/e2e-dry-run.test.ts` moving `package/(allow|refuse)` from never-used to allowed (git diff of existing test files shows no other changed expect or route-list lines); server typecheck and the milestone's focused tests pass with counts recorded (AC142, FR144 (6), FR137 as amended).

### Baseline

38e17c064526a7a48a216f63c2672b81feca8f77 on m63zx-package-answers

### Evidence

- M63zx-AC1: server/scripts/e2e-runner-package-answers.test.ts "an npm request in a TypeScript project gets exactly one package/allow and the run carries on to its normal end" and "a pypi request in a TypeScript project gets exactly one package/refuse ..." (plus a packageAnswerFor table test); verifier .harness/evidence/M63zx-T1-verifier.log.
- M63zx-AC2: same file, "two package requests on one job get one answer each, none twice, even when the server's view is a poll behind" (answers 1 allow, 2 refuse; runner.log and report.md `## Package requests` lines name registry, name@version, reason and answer) and "react then react-dom both allowed, once each".
- M63zx-AC3: same file, "a job waiting for library_step still fails the run at once with today's reason" (reason `job j1 is waiting for library_step, which the runner does not answer`, no POST /v1/jobs sent); task_question likewise.
- M63zx-AC4: git diff 38e17c06..1272f4a1 of existing tests: e2e-dry-run.test.ts NEVER_ROUTES drops `package\/(allow|refuse)|` (1 line); e2e-runner-failures.test.ts the same plus one PHONE_ROUTES line `/^POST \/v1\/jobs\/[^/]+\/package\/(allow|refuse)$/`; no other line changed (verifier: Tests Weakened NO). Focused 28 pass 0 fail (package-answers 9, failures 8, dry-run 3, runner 8); typecheck exit 0.
- Tasks: T1 runner package answers + tests + route lists (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS, 1272f4a1.

### Validation

- `cd server && bun test scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-runner.test.ts` -> 28 pass, 0 fail (verifier run).
- `cd server && bun run typecheck` -> exit 0.

### Review

Cycle 1: PASS (tier Mid, model sonnet; T1 Mid/sonnet; diff 38e17c06..075164cd). AC1-AC4 PASS; findings 0 blocker / 0 important / 0 optional (no report file; validation .harness/evidence/M63zx-review.log: focused 28 pass 0 fail, typecheck exit 0). Real server not contacted.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 in a requirements session after the FR141 driver's plan-fix session stopped at FR137's test-assertion stop (run 2026-11-07T14-58-24-832Z-h0kv01, fix loop round 5); owner OK in chat (FR144). 4 criteria; shape OK; signals none; one outcome, not split.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature 95d502f3, job e2738316); test server started on HEAD; re-run feature (a) live as Round 5. The driver can start straight at this milestone: `cd server && bun run scripts/e2e-driver.ts start --round 5 --start-at build --milestone M63zx --feature e2e-front-end-screen`.
- Seen while planning, not this milestone's work: M63zw's build session recorded that /harness:implement was not installed in the driver's headless sessions, so they follow the harness steps from the record by hand (M63zr's pattern). The M63zw task tier was recorded as 'Strong' (not a valid tier); corrected to 'Top' in state.json at this planning.
- Built 2026-11-07 on branch m63zx-package-answers (an older branch m63zx-runner-package-answers, created earlier by the driver at c81962d9 with no M63zx commits, was left as found).
- Left untouched, not committed: untracked server/scripts/e2e-runner-package.test.ts, written by the stopped driver build session before M63zy (unreviewed; the new tests in e2e-runner-package-answers.test.ts started from it). Owner decides whether to delete it; it is not part of this milestone. Also the stash "M63zx partial build by driver session" is untouched.
- Verifier observation: the runner answers with body `{}` like its existing approve call; if a chat reply were in progress on the test server the route would return 409 confirmation_required (jobs.ts confirmPastReply). The runner never chats, so not expected in a run.
- milestones.md is ~3340 lines, well past the 400-line archiving threshold; archiving deferred this phase (one-task milestone), to be done as a Cheap task in a later phase.

