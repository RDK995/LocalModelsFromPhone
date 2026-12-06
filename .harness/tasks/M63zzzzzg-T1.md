TASK M63zzzzzg-T1

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — a new runner branch, an injectable stand-in session helper and a report section, with stub-server tests as the oracle.

Goal:
In the e2e runner (server/scripts/e2e-runner.ts), when a test-server job is `waiting_for_you` with `waiting_for === "task_question"`, the runner asks a fresh headless Claude "stand-in" (acting for the owner) to pick one option with a one-line reason, sends that choice through the existing answer route `POST /v1/jobs/{id}/task-question` with body `{ "choice": <option index> }`, and the run goes on. At most 3 helped answers per run; a 4th task question ends the run as today. Any helped answer makes the run a FAIL: the run report says `- Result: FAIL (helped N)` and lists every helped answer.

Relevant Requirements:
- FR225 (.harness/requirements.md lines 4574-4583), AC224 (lines 6403-6405); amends FR135 (lines 1550-1563) and FR137.
- This milestone is the runner half only. The driver's round log, run table, end condition (FR138) and diagnosis are the NEXT milestone (M63zzzzzh) — do not change server/scripts/e2e-driver.ts, e2e-round-log.ts or the run table.

Acceptance Criteria:
- M63zzzzzg-AC1: Runner tests (stub server and stub stand-in session) show a task_question's question, options and the job's recent failure given to a fresh stand-in session, its chosen option sent through the existing answer route, and the run going on.
- M63zzzzzg-AC2: Up to 3 helped answers are given in one run; a 4th task question ends the run as today.
- M63zzzzzg-AC3: The run report lists each helped answer (job, task, question, options, choice, reason) and gives the run's result as "FAIL (helped N)", never a pass, even when every job is approved.
- M63zzzzzg-AC4: The real app's task question behaviour is unchanged (existing server task-question tests pass with no assertion changed and NO server/src change at all); the FR221 gate corpus test passes; the focused runner tests pass with counts recorded.

Design (decided; follow it):
1. Server data you read (do not change it): the job record from `GET /v1/jobs/{id}` has `task_question: { at, task (0-based index into plan.tasks), question, options: string[], decision }` (see server/src/jobs/jobStore.ts:186-194, 291) and the job's recent failure fields (see jobStore.ts around lines 205-220 — find the field the served job carries for the last failure: its check and trimmed output / worker reason). Confirm the served shape in server/src/http/jobRoutes.ts (`served(...)`). Only answer when `task_question.decision` is null.
2. Stand-in seam: add an optional `standIn` to `RunnerOptions`: `(input: StandInInput) => Promise<{ choice: number; reason: string }>`, where `StandInInput` carries job id, task number, question, options and the recent failure text (trimmed to a bounded length, e.g. 2000 chars). Tests pass a stub. Each call is a fresh session (no shared state between calls).
3. Default stand-in (used by the runner's CLI `main`, never by tests): in server/scripts/e2e-driver-sessions.ts add exported, unit-testable helpers alongside `sessionCommand`: `standInPrompt(input)` (says it acts for the owner, gives the question, the numbered options and the recent failure, and asks for a reply of exactly one JSON object `{"choice": <index>, "reason": "<one line>"}`), `standInCommand(input, opts)` (same headless claude shape, env, deny rules and plugin dir as `sessionCommand`, `--output-format json`, `--max-turns 1`, `--name e2e-stand-in-<job>`), and `parseStandInReply(output, optionCount)` returning `{choice, reason}` or undefined for an unusable reply (bad JSON, out-of-range or non-integer choice, empty reason; reason collapsed to one line). The runner's default spawns that command (Bun.spawn, with a time limit e.g. 5 minutes). If the stand-in gives no usable choice, the run ends as a failure with a plain reason naming the job (deterministic; no retry loop).
4. Limit: count helped answers per run; dedupe so one pending task question is answered once (key on job id + task_question.at). When a 4th task question arrives, do not call the stand-in; end the run with the same text as today's stop, plus a note, i.e. `job ${id} is waiting for task_question, which the runner does not answer (the run already had 3 helped answers)`.
5. Result: add `helped` (array of the helped answers: job, task, question, options, choice index, chosen option label, reason) to `RunResult`. If any helped answer was given, `pass` is false even when `finish` would have passed; the reason then says the feature reached done with all jobs approved but N task questions were answered by the stand-in. A run that fails for another reason keeps its own reason but still reports the helped count. The CLI's printed line and exit code follow `pass` (so a helped run exits 1).
6. Report (writeRunFolder): `- Result: PASS` / `- Result: FAIL` unchanged when there are no helped answers; `- Result: FAIL (helped N)` when N > 0. Add a `## Helped answers` section listing each as `- job <id>, task <n>, question "<q>", options [<o0> | <o1> ...]: chose <i> "<label>" — <reason>` (or `- none`). Also `say(...)` a log line per helped answer, like the package/job-question answers do. Keep the existing `^- Result: (PASS|FAIL)` prefix so readers (e.g. e2e-driver-practice.ts lowercase readers, round log) are not broken; do not edit those readers.

Relevant Files:
- server/scripts/e2e-runner.ts (tendJob at ~413-441 — the `waiting_for !== "approval"` throw at ~430 is today's stop; answerPackage/answerJobQuestions ~444-473 are the pattern to copy; finish ~475; writeRunFolder ~505; CLI main near the end)
- server/scripts/e2e-driver-sessions.ts (sessionCommand ~259-297, SESSION_DENY_RULES, SESSION_SIGN_IN_ENV)
- Existing runner tests for the stub-server pattern: server/scripts/e2e-runner-job-questions.test.ts, e2e-runner-package-answers.test.ts, e2e-runner.test.ts
- server/src/jobs/jobStore.ts, server/src/jobs/jobs.ts:1548-1570 (answerTaskQuestion), server/src/http/jobRoutes.ts:386-400 (read only)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-runner-stand-in.test.ts (new)
- server/scripts/e2e-driver-sessions.test.ts (add tests for the new helpers only; do not change existing assertions)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change any existing test assertion. No change anywhere under server/src.
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.
- Tests never spawn a real claude and never touch the owner's real server (127.0.0.1:7789). Do not start the e2e driver.
- Run tests from server/, in the foreground, at most ~8 files per bun test invocation; never background a command. No full suite.
- Do not commit; do not git stash; do not touch .harness/ or untracked files under reports/, research_notes/, server/fixtures/.

Tests:
- `cd server && bun test scripts/e2e-runner-stand-in.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-resume.test.ts`
- `cd server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-features.test.ts scripts/e2e-runner-job-question-text.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-warnings.test.ts` (note: scripts/e2e-runner-package.test.ts is a pre-existing untracked file not owned by this task; report its result but do not edit it)
- `cd server && bun test src/http/jobsLadder.test.ts src/jobs/gateCorpus.test.ts` (unchanged real-app task-question behaviour + FR221 gate corpus)
- `cd server && bun run typecheck`

The new test file must cover, with a stub HTTP server and a stub `standIn`: (a) the stand-in receives the question, options and the recent failure, and the runner POSTs `{choice}` to `/v1/jobs/{id}/task-question` and continues to done; (b) 3 helped answers given, the 4th task question ends the run with the stated reason and the stand-in not called a 4th time; (c) a run where every job is approved after a helped answer gives `pass: false`, report `- Result: FAIL (helped 1)` and a `## Helped answers` line with job, task, question, options, choice and reason; (d) an unusable stand-in reply ends the run as a failure. Unit tests for `standInPrompt`, `standInCommand` (flags, `--max-turns 1`, deny rules) and `parseStandInReply` go in e2e-driver-sessions.test.ts.

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail/expect counts)
- Test result
- Unresolved issues
