# DRAFT — agreed requirements amendment: e2e fix loop fundamentals (2026-11-12)

Status: AGREED by owner 2026-11-12 ("Yes", after the full interpretation below was shown).
NOT yet merged into `.harness/requirements.md`: the live e2e driver (pid 38991, `--max-rounds 10`,
started at M63zzzzv) plans its own fixes into that file on its own branches. Merge this after the
driver's runs finish ("Let the runs finish"). Number the FRs/ACs after the highest id present at
merge time (FR220/AC219 at the time of drafting). Then plan milestones in the order A, B, C, D, E, F
(G may run anywhere, it changes no code), then one live re-run of e2e-front-end-screen, then restart
the loop.

Source: the 2026-11-12 analysis of 73 runs (1 pass: Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`),
evidence `.harness/evidence/e2e/run-table.md` and each run's `diagnosis.json` / `diagnosis.md`.
Hand classification of ~67 diagnosed failures: red-stage gate (test wrongly accepted / rejected /
locked when wrong) ~19; task/file ownership in the plan ~14; model-written step-definition code
~13 (ended by the fixed check menu); generated-project tooling ~10; reviewer, turn budget, runner ~11.
~40 of 73 runs ended on an unanswered `task_question`.

## Functional Requirements (to be numbered)

- [FR-A] **Gate decision replay corpus with a no-worse gate.** Every accept/reject decision the
  server's gates made in the saved e2e runs (feature plan and its checks, scenario proposals,
  scenario review verdict handling, red-stage acceptance/rejection and locking, plan and split
  acceptance, already-done endings) is kept as a replay set with its right answer. This extends
  FR179 (plan replay, `src/jobs/planReplay.test.ts`) and FR186 (red-test replay). Labels are
  written by Claude from each run's diagnosis; a decision whose right answer the evidence does not
  settle is left out and listed, never guessed. A fast test replays every case through the current
  code, reports counts per gate, and fails when any case's decision is now wrong (owner's earlier
  "Block if it gets worse" rule applies to every loop fix and every milestone below). The corpus
  must contain cases that show the known slips: Run 37's good red test rejected by the M63zzzl
  check; the server's screen-test preload crash and the preload lost after a fresh retry (c5c5u1,
  r61via); a server-installed package blamed on the worker (c0sinu); the out-of-project path guard
  variants (i35hy6, dv17lz, vs5mqp); the labelled reviewer scenario names (smr8pj, kx2of4).
- [FR-B] **One home for the red-stage rules, no behaviour change.** The red-stage special-case
  modules (`server/src/jobs/red*.ts`, 15 at drafting time, plus any the current loop adds) and the
  red-stage logic in `jobs.ts` are brought into one module with one table of rules (rule, what it
  detects, decision, plain reason). Proof of no behaviour change: every FR-A case and every existing
  test gives the same result before and after. Ordered after FR-A.
- [FR-C] **A wrong locked test can be disputed and rewritten.** When the worker keeps failing the
  green stage against a locked red test with the same failure, the server first applies fixed rules
  that prove the test cannot pass (e.g. reads outside the project, needs a file no task of the job
  may create, crashes before any assertion, contradicts another locked check). If no rule decides,
  the job's review model (not the worker) judges whether the test is wrong. If wrong: the test is
  unlocked and rewritten; the new test must check the same scenario, must fail first, and passes
  through the same red-stage gate. At most once per task; after that the task goes stuck/asks as
  today. The worker can never loosen its own test. Every dispute, its decider (rule name or model)
  and outcome appear in the job events and the e2e run report. Applies to the real app, not only
  the test server.
- [FR-D] **Task file limits widen to the job.** A task may change any file its job is allowed to
  change (job-level boundary), replacing per-task file ownership. Each task's own red test must
  still fail before its work begins; the existing already-done handling (FR216/FR220) covers a task
  whose work an earlier task already did. Plan checks and repairs that exist only to enforce
  per-task ownership are removed or relaxed accordingly (existing test assertion changes for this
  are covered by this agreement, as a class). Applies to the real app.
- [FR-E] **A stand-in owner answers stuck task questions in e2e runs only.** When a test-server job
  waits on a `task_question`, the e2e runner asks a Claude stand-in (headless session, same style
  as the driver's other steps) to pick the most sensible option, and the run continues. At most 3
  helped answers per run; the 4th stops the run as today. A run with any helped answer is never a
  pass (its own result, e.g. "FAIL (helped N)") and every helped answer (question, options, choice,
  reason) is in the run report. The diagnosis covers every trap in the run; its fixes count as one
  round. The real app is unchanged: the owner is still asked.
- [FR-F] **Earlier passes are re-checked live every 5 fixes.** After every 5 loop fixes, the driver
  re-runs, for real, each test feature that has passed before (currently e2e-front-end-screen).
  A failure there is an ordinary loop failure (diagnose, fix). Also: once A-E are built, one live
  re-run of e2e-front-end-screen happens before the loop restarts.
- [FR-G] **Report: slow feature planning and the reviewer model.** Measure where the feature stage
  time goes from answers to plan approval (20-70 min on e2e-word-count; run vs5mqp 66 of 93 min:
  `/enough` 08:05:18Z -> plan approve 09:11:41Z), per model call. Replay the scenario reviews from
  the recent word-count runs (incl. smr8pj, kx2of4) through gemma4:31b (current review model since
  2026-11-11) and qwen3.8:27b, and compare. Output a written report; the owner decides any model
  switch or fix. No automatic model switch.

## Acceptance Criteria (to be numbered)

- [AC-A] The corpus test runs in the focused suite, reports per-gate counts, fails on any worsened
  case, and includes at least one case for each known slip listed in FR-A; the excluded (unsure)
  cases are listed in a file next to it.
- [AC-B] After consolidation all FR-A cases and the existing server suite give identical results;
  the red-stage rule table exists in one module.
- [AC-C] Unit tests show: a rule-proven wrong locked test is unlocked and rewritten; a model-judged
  wrong test is unlocked; a model-judged right test stays locked; a second dispute on the same task
  is refused; the rewritten test must still fail first and cover the same scenario; the worker
  cannot trigger an unlock by itself. Dispute shows in job events and the run report.
- [AC-D] A task may edit a file planned for another task of the same job; a file outside the job is
  still refused; a task's red test must still fail first.
- [AC-E] Runner tests show a stand-in answer continues the run, the 4th trap stops it, a helped run
  is never PASS, and the report lists each helped answer.
- [AC-F] Driver tests show the re-check is scheduled after every 5th fix for each previously passed
  feature; the post-build live re-run of e2e-front-end-screen is recorded in the round log.
- [AC-G] The report exists under `.harness/evidence/` with the timing breakdown and the two-model
  review comparison.

## Decisions / Clarifications (owner, 2026-11-12)

- "Let the runs finish. Plan the all the changes now using /harness:roast-requirements" — the live
  driver's remaining runs are not stopped; this is planned now and built after.
- Wrong locked tests: "Rules, then checker (Recommended)" (rejected: fixed rules only; checking
  model only).
- Stuck questions in test runs: "Stand-in answers (Recommended)" (rejected: skip to next job; keep
  as today).
- Task file limits: "Any file in the job (Recommended)" (rejected: auto-merge stuck steps; keep
  per-step limits).
- Re-checking earlier passes: "Live re-run every 5 fixes" (owner chose this over the recommended
  one live re-run after the batch plus offline check, and over offline-only).
- Full interpretation (A-G, order, real-app effect of C and D, non-goals) agreed: "Yes".
- Made by Claude: corpus labels by Claude from diagnoses (unsure left out); stand-in is a Claude
  session; multiple traps in one run = one round; at most 3 helped answers per run; one dispute per
  task.

## Non-Goals

- No fallback/safe plan when the model keeps writing bad plans (owner rejected 2026-11-09: "Stop as today").
- No model fine-tuning (owner 2026-11-07).
- No automatic switch of job or review model.

## Open Questions

None
