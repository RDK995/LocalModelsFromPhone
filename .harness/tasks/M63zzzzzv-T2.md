TASK M63zzzzzv-T2  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: job plan loop change in jobs.ts plus route tests through the fake model server)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzv-rules.txt (session rules; follow exactly).

Context: task T1 (commit fb855c4e) already makes derivePlanFields move a task's own test file out of files into test_file
(server/src/jobs/taskPlanDerive.ts, moveOwnTestFileOut). Do not change that.

Goal:
In the job plan loop (server/src/jobs/jobs.ts ~3029-3111, the `for (let attempt = 1; attempt <= MAX_PLAN_ATTEMPTS; ...)` loop whose model
call uses format PLAN_FORM_SCHEMA and acceptPlanReply mode "plan"), for a red/green job (job.task_rule === "red_green"), when the reply
is rejected (checked.ok false) and EVERY reason in checked.reasons is a missing-test_file reason (the text validatePlan produces at
server/src/jobs/taskPlan.ts:212: `Task ${n} has no test_file. Give task ${n} a test_file: ...`), the job goes stuck at once after that
reply: the plan_rejected event and the model_calls record are written exactly as today for that attempt, then stuck(...) is called with
a plain reason and the function returns null — no further plan call. The plain reason, per task named in those reasons (1-based n,
files as the model sent them in its reply for that task):
  `The server could not work out a test file for task 1 (files: src/App.tsx, src/App.test.tsx), and the model's plan form cannot carry one, so the plan was not sent back.`
(several tasks: one such sentence per task joined by a space, or a single sentence naming each "task N (files: ...)" — pick one and
keep it simple). Get the task's files by parsing the reply content (JSON.parse in a try; tasks[n-1].files if a string array; if not
available, say `(files: unknown)`). Match the reason with a regex on the stable prefix `^Task (\d+) has no test_file\.` — do NOT edit
validatePlan or its texts. Other reasons (or a mix) keep today's three tries and today's texts. Non-red/green jobs unchanged. The split
path (~3604, mode "split") unchanged. Keep the change small: a helper (exported pure function, e.g. in jobs.ts or a small new module
server/src/jobs/planNoTestFileStop.ts) that takes (reasons, replyContent) and returns the stuck reason or null, plus the few lines in
the loop.

Red -> Green -> Refactor: write the route tests first, see the relevant ones fail, then implement.

Relevant Requirements:
FR238 (2), (3) — .harness/requirements.md lines 4920-4954. AC237 lines 6846-6851. Milestone M63zzzzzv-AC2.

Acceptance Criteria (new route test file server/src/http/jobsPlanOwnTestInFiles.test.ts, modelled on the existing route tests that run a
red/green job's plan through the fake model, e.g. server/src/http/jobsPlanRedGreen.test.ts / jobsPlanFillTestFile.test.ts /
jobsPlanThirdAttempt.test.ts — reuse their setup helpers; red/green ON):
- (A) The run's plan reply
  {"tasks":[{"goal":"Create the App component with a header and verify it renders correctly","files":["src/App.tsx","src/App.test.tsx"],"scenarios":[<the job's approved scenario name>]}]}
  (approved scenario name as the test's job uses, e.g. "Header is displayed on the screen" if you set it up that way) is accepted:
  a plan_accepted event, no plan_rejected event, exactly one plan_test_file_added event whose detail names src/App.test.tsx,
  and the job's plan task has files ["src/App.tsx"] and test_file "src/App.test.tsx". (If the job's project is a TypeScript kit the
  runner is "bun test".)
- (B) A reply whose only validatePlan reasons are "has no test_file" (pick a reply the derive step cannot place a test file for —
  e.g. a red/green source task whose first non-test file's derived test name and any listed test files cannot be used, or, if no
  such real reply exists, stub/inject the derive so the only reason is "has no test_file"; prefer a real reply; explain the choice in
  a comment) goes stuck after exactly ONE plan model call: exactly one plan_rejected, the job's stuck reason contains
  "could not work out a test file for task 1" and the task's files.
- (C) A reply rejected for another reason (e.g. a scenario name not approved / an uncovered scenario) still gets three plan calls and
  the existing "The plan was rejected 3 times:" stuck text.
- Optionally a unit test of the helper.
- G2 and G3 pass (existing tests unchanged), the new file passes, GR passes, TC passes.

Relevant Files:
- server/src/jobs/jobs.ts (plan loop ~3029-3111; stuck(); MAX_PLAN_ATTEMPTS)
- server/src/jobs/planAccept.ts (acceptPlanReply), server/src/jobs/taskPlan.ts (~200-215 reasons), server/src/jobs/taskPlanDerive.ts
- server/src/http/jobsPlanRedGreen.test.ts, server/src/http/jobsPlanFillTestFile.test.ts, server/src/http/jobsPlanThirdAttempt.test.ts, server/src/http/jobsPlanDerive.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/planNoTestFileStop.ts (new, optional)
- server/src/jobs/planNoTestFileStop.test.ts (new, optional)
- server/src/http/jobsPlanOwnTestInFiles.test.ts (new)

Constraints:
- Follow existing repository patterns (FR-naming comments). Do not change unrelated behaviour. No dependencies. Do not weaken tests.
- No prompt, schema, validatePlan or existing reason/stuck-text change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanOwnTestInFiles.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanDerive.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts   (add src/jobs/planNoTestFileStop.test.ts if created)
then: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
(Also run G2 and G3 from the rules file as separate foreground calls and report their counts.)

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
