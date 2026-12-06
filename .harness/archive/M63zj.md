## M63zj — A runner that plays the owner takes one test feature through the test server by HTTP to a pass with a stubbed model, and leaves the run's report, records, log and git log

Status: DONE

### Outcome

FR135 (AC133 pass part). Signals: none (about 2-3 production files - the runner script and its HTTP/report helpers; 3-5 worker tasks). The split from M63zk was made at generation on two signals for the whole runner (WORKER_TASKS_GT_6 and MULTIPLE_OUTCOMES: the pass walk and the failure stops plus busy check are separately demonstrable). A script drives one test feature end to end against the test server (M63zi) by HTTP only, using the same routes the phone uses, with no screens: it makes a new empty project of the feature's language from the kit, asks for the feature with its fixed request, answers each question round with the suggested answer (the first offered option; for an open question the feature's fixed short answer, else "No preference"), ends question rounds when the feature allows, approves the plan only if every planned job has at least one check of its own, approves each job's proposed checks (including an FR131 rewrite) and signs off each job that reaches sign-off. A pass is the feature at *done* with every planned job approved and none skipped. Each run writes `.harness/evidence/e2e/<run id>/` (folder overridable in tests): a short plain-words report (which feature, the code commit, pass or fail, where it stopped and the server's reason, how long each stage took), the feature record and every job record as the server returns them, the runner's log of every request and answer, and the test project's git log. Main risk: scripting a stubbed model through a whole feature (questions, plan, checks, step definitions, reviews, sign-off); reuse the existing fakes (server/scripts/fake-ollama.ts, the replay in server/scripts/m51s-check-proof.ts, the stubbed-model helpers in the server feature tests) rather than writing a new one. The test feature definition here may be a test fixture; the owner-editable features file is M63zl. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR135. Traces to: FR135, FR136, FR134, FR64, FR66, FR72, FR102, FR103, FR104, FR131, AC133.

### Architecture

C9, C4, C16

### As-Built

.harness/as-built/M63zj.md - RECORDED: 3 of 9 files attributed to C9, 2 edges observed, 2 claim mismatches (C4 claimed but no changed file constitutes it - the runner only calls C4 routes; C16 claimed but no changed file constitutes it and architecture.md has no ### C16 component entry).

### Acceptance Criteria

- [x] **M63zj-AC1**: Tests with a stubbed model show the runner, started from the command line against a server started as the test server, make a new empty TypeScript project from the kit, ask for the feature with its fixed request, answer each question round with the first offered option (an open question with the feature's fixed short answer, else "No preference"), end question rounds when the feature allows, and approve the plan because every planned job has a check of its own (FR135, AC133).
- [x] **M63zj-AC2**: The same tests show the runner approve each job's proposed checks, including an FR131 rewrite, sign off each job that reaches sign-off, and end as a pass only when the feature is *done* with every planned job approved and none skipped; its request log shows only routes the phone uses and no try again, re-plan, skip or stop (FR135, AC133).
- [x] **M63zj-AC3**: Tests show a run writes under its run folder (`.harness/evidence/e2e/<run id>/` by default) a short plain-words report naming the feature, the code commit, pass or fail, where it stopped with the server's reason and how long each stage took, plus the feature record and every job record as the server returned them, the runner's log of every request and answer, and the test project's git log (FR136, AC133).

### Baseline

a918d0743a4a9545296c13f3d4efba64bc56a48e on m63zj-runner

### Evidence

- M63zj-T1 (runner `server/scripts/e2e-runner.ts`, test `server/scripts/e2e-runner.test.ts`, fixture `server/scripts/fixtures/e2e/shout-feature.json`) — Mid (sonnet) attempt 3 FAIL at verification: tests exit 0 (8 pass 0 fail) and typecheck 0, files allowed, no test weakened, but criteria unasserted: the request bodies (language typescript, fixed request, first-option answer), the open-question fixed short answer / "No preference" branch (never reached), that the second checks approval is the FR131 rewrite, the non-zero exit on a fail, and the plan guard (.harness/evidence/M63zj-T1-verifier.log) → missing assertions split to M63zj-T1b (Cheap). T1 files left uncommitted on the branch until T1b is verified.
- M63zj-T1b (missing assertions) — Cheap (haiku) attempt 1 PASS: verifier exit 0, `bun test scripts/e2e-runner.test.ts scripts/test-server.test.ts` 11 pass 0 fail + typecheck 0; criteria asserted at e2e-runner.test.ts:179 (project language typescript), :181 (fixed request), :183 (first option), :184-191 (approved proposal 2 'Shout loudly at Ann'), :195-208 (wrong token -> non-zero, one FAIL line), :213-218 unit chooseAnswers (open question -> fixed answer / 'No preference'; e2e form impossible, server requires 2-4 options, featureQuestions.ts:70), :221-224 unit everyJobHasCheck. Red: .harness/evidence/M63zj-T1b-red1.log, -red2.log. Evidence .harness/evidence/M63zj-T1b-verifier.log. T1 + T1b accepted and committed together.
- M63zj-T2 (run folder) — Mid (sonnet) attempt 3 PASS: verifier exit 0, `bun test scripts/e2e-runner.test.ts` 7 pass 0 fail + typecheck 0, files allowed, Tests Weakened NO (only --out-dir appended to two T1 spawn calls); report.md (feature, commit sha, PASS, done, stage names, job ids), feature.json, jobs/<id>.json, requests.jsonl (one line per route), git-log.txt (kit initial commit) asserted; fail run writes FAIL + 401; defaultRunDir unit. Red .harness/evidence/M63zj-T2-worker-red.log. Evidence .harness/evidence/M63zj-T2-verifier.log.
- M63zj-T2b (report assertions) — Cheap (haiku) attempt 1 PASS: verifier exit 0, `bun test scripts/e2e-runner.test.ts` 8 pass 0 fail + typecheck 0, files allowed (runner: responseExcerpt extracted, same behaviour), Tests Weakened NO; asserts per-stage and per-job timing lines, '- Result: PASS' line, 'Where it stopped' (done on pass; 'in the project stage' on the refused run), '- The server's reason:' line with the 401 and the server's text, excerpt cap 2000 (unit). Red .harness/evidence/M63zj-T2b-red.log. Evidence .harness/evidence/M63zj-T2b-verifier.log.
- Task ladder: T1 Mid attempt 3 FAIL (criteria unasserted) -> T1b Cheap attempt 1 PASS (T1+T1b committed f24975a4); T2 Mid attempt 3 PASS (66e91f27); T2b Cheap attempt 1 PASS.

### Validation

- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts scripts/test-server.test.ts && bun run typecheck` (focused only, owner 2026-10-18; full server suite runs once at batch end, M63zl-AC4). The tests start their own test server on a free loopback port with temp homes and the stubbed model, never contact 127.0.0.1:7789, and write run folders only to temp dirs (--out-dir). Evidence: .harness/evidence/M63zj-T1-verifier.log, .harness/evidence/M63zj-T1b-verifier.log, .harness/evidence/M63zj-T2-verifier.log, .harness/evidence/M63zj-T2b-verifier.log.

### Review

- Cycle 1 (2026-11-06): PASS, tier Mid, model sonnet, reason HIGHEST_TASK_MID, scope FULL, diff a918d074..8d9b54c0. AC1-AC3 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran e2e-runner.test.ts + test-server.test.ts (15 pass, 0 fail) and typecheck (clean); log .harness/evidence/M63zj-review.log.

### Review Cycles

0

### Follow-ups

- Size/shape check at pickup: 3 criteria (run it); shape OK (runner spawned from the command line against the test server over HTTP). Signals: none.
- M63zj-T1: 'ends question rounds when the feature allows' is implemented as answer round 1, then POST enough when a further round arrives (the server accepts enough in any asking/waiting_for_you state, server/src/http/featureRoutes.ts:364-378).
- M63zj-T1: fake-ollama.ts has no /api/version; the runner test fronts it with a small proxy answering the pinned version. Adding the route to fake-ollama.ts would be tidier.
- M63zj-T1b: the open-question branch is unit-tested only — the server's feature-question validator requires 2-4 options (server/src/jobs/featureQuestions.ts:70), so a feature round never carries an open question. AC6's fail case uses a wrong token.
- M63zj-T1: the runner fails a run on a job's own questions, package or library-step requests instead of answering them; FR135 does not say how the owner-player answers those.
- Archived M63zh at the open of M63zj (3327 -> 3248 lines). milestones.md stays above 400: the rest is archived stubs or protected (M63zi most recently settled, M63zj-M63zm open, M64 BLOCKED).
- Size/shape: 3 criteria (run it); shape OK (the runner run from the command line against a server over HTTP). Signals: none. Split from M63zk at generation: the whole runner carried WORKER_TASKS_GT_6 and MULTIPLE_OUTCOMES.
- Ordering: Planned 2026-11-06 after requirements commit bd728997 (FR134-FR138, AC132-AC135, AC105 amended: the M64 phone run waits until the automatic loop's end condition is met). Inserted before M64 after M63zh (suffixed, not renumbered). Order M63zi (test server on its own loopback port, token and folders; FR134, AC132) -> M63zj (runner plays the owner on one feature to a pass with a stubbed model and leaves the run folder; FR135, AC133 pass part) -> M63zk (runner's failure stops, never-retry rule and the busy check on the real server; FR136, AC133 rest) -> M63zl (routine, test features file, stubbed dry run with round log and diagnosis; FR137, FR138, AC134; end-of-batch server typecheck and full suite, AC135 part) -> M63zm (one live round with the real model on feature (a), AC135) -> any fix milestones the loop's later rounds plan (FR137 step 4, each planned when the owner says yes) -> M64 (one final phone run, AC105). The test server comes first because every later slice runs against it and its isolation from the owner's data is the property most costly to get wrong; the runner's pass path then proves the HTTP walk end to end before failure handling deepens it; the routine needs a working runner for its dry run; the live round is last and proof only.

