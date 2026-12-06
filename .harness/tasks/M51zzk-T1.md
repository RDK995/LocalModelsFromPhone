TASK M51zzk-T1

Routing: tier Top, model opus, reason_code DIFFICULT_CONCURRENCY, detail: a new stuck transition across the whole async setup chain (questions, proposals, FR78 reviews, step definitions, red gate), resumed through several owner-action entry points (answers, approval, FR84 library-step answer) and an in-flight model call; the clock and the owner-wait exclusion must be threaded through all of them without disturbing FR71's budget.

Goal:
FR87: a job's setup (from the job being created until planning starts) gets a time limit, 30 minutes by default (server setting). Time the job spends waiting for the owner is not counted; FR82 model-swap time is counted. Once the limit is passed - at the latest when the model call in flight returns - the job makes no further model call and becomes *stuck* with the reason "Setup took longer than 30 minutes" and the stage it was in. This task implements it and proves AC1 and AC3 below; task T2 (a later, separate worker) adds the AC2 and AC4 tests.

Relevant Requirements:
- .harness/requirements.md FR87 (lines 802-811) and AC74 (lines 1370-1376). Read both. Also FR71 (job time budget, starts at planning) - grep `[FR71]`.

Acceptance Criteria (milestone M51zzk, verbatim; this task proves AC1 and AC3, and must not break AC2/AC4):
- M51zzk-AC1: Through the server API with a fake clock and a scripted fake Ollama, a job whose setup passes 30 minutes (server setting, default 30) becomes *stuck* with the reason "Setup took longer than 30 minutes" and the stage it was in, and makes no further model call once the call in flight returns.
- M51zzk-AC2: A job stuck on the setup limit keeps its branch and worktree and can be thrown away like any *stuck* job, both when a worktree exists and when it does not yet.
- M51zzk-AC3: Time *waiting for you* is not counted (a job that waits 2 hours for an answer and has 10 minutes of setup work is not stopped), and FR82 model-swap time is counted.
- M51zzk-AC4: A job finishing setup in under 30 minutes is unaffected, and FR71's job time budget still starts at planning.

Background (code map from reconnaissance at 902662e; line numbers approximate, re-read the code):
- server/src/jobs/jobs.ts (3073 lines). TaskLimits interface :228 (has `clock?: () => number`, `jobBudgetMs?`); the service constructor takes `limits: TaskLimits = {}` (:427). Constants in server/src/jobs/jobModel.ts (:56-62, e.g. MAX_JOB_MS).
- Setup chain, pre-approval: job creation (~:506 `created_at`), askQuestions :2823 (questions -> `waiting_for_you`/`answers` :2859, or straight to proposeScenarios), proposeScenarios :2371 (proposal attempts, FR78 scenario review reviewScenarios :2525) -> `waiting_for_you`/`approval` (:2500). Answer and approval entry points resume the chain (approve :935 queues the job via the scheduler).
- Setup chain, post-approval: startJob :1078 (fresh -> stage "checking", createWorktree :1146 then writeAndProveChecks :1176; step-definition attempt loop :1223 with Date.now at :1230/:1266/:1301/:1325; FR84 library-step owner wait :1270 / :2244; step-definition review reviewStepDefinitions :2592 with FR82 swap ensureReviewModel :2931 / restoreJobModel :2947; red gate runRedGate :1424) -> stage "planning" (:1481) -> runJob :1564.
- FR71 budget: runJob :1575-1576 `ctx.start = (this.limits.clock ?? Date.now)()`, owner-wait pause accounting :1954-1957 and :2115-2118, budget check :2020-2026. This must not change.
- markStuck :249 (sets state "stuck", pushes a "stuck" event, `job.stuck ??= {...}`). StuckView in server/src/jobs/jobStore.ts :170-177 (`reason`, `failing_check`, `output`, `steps_tried`). Job has `stage: string | null` (:207) and `waiting_for` (:188).
- The phone (mobile/src/ui/jobsScreen.ts stuckView :414-422, mobile/src/app/job/[id].tsx :458-472) shows "Stuck", the failing-check label when failing_check is non-null, and `job.stuck.output`. It does not show `stuck.reason`. So for the phone to show the reason and the stage without a mobile change, the stage must be in `stuck.output`.
- Fake-clock tests exist: server/src/http/jobsLadder.test.ts :56 passes `taskLimits: { clock: () => clockMs, ...limits }` in the server's jobs config. Scripted fake Ollama examples: server/src/http/jobsRedGate.test.ts, jobsChecks.test.ts, jobsScenarioReview.test.ts, jobsReviewModel.test.ts (FR82 swap). Copy their style; there is no shared exported helper.
- Server settings are environment variables documented at the top of server/src/index.ts (`PHONE_MODELS_*`).

Decisions already taken (follow them):
1. Setting: add `setupLimitMs?: number` to TaskLimits (doc comment citing FR87), default `MAX_SETUP_MS = 30 * 60 * 1000` exported from server/src/jobs/jobModel.ts next to MAX_JOB_MS. Add a server setting `PHONE_MODELS_JOB_SETUP_MINUTES` (default 30; a positive number, otherwise the default) documented in index.ts's header, wired into the jobs service's taskLimits the way the existing jobs config is wired. If wiring an env var turns out to require touching files outside the allowed list, stop and report instead of widening scope.
2. Clock: the setup limit uses the injected `this.limits.clock ?? Date.now` - setup must read the injected clock for its limit (the existing `Date.now()` used for `duration_ms` of model_calls may stay; only the limit's measurements must use the injected clock).
3. What counts: the setup clock runs only while setup work is in progress - from job creation through the pre-approval chain (questions, proposals, scenario reviews) and, after approval, from startJob's fresh start through createWorktree, the step definitions, the step-definition review (FR82 model swap time included: it is inside the active work) and the red gate, until planning starts. It does NOT run while the job is `waiting_for_you` (answers, approval, FR84 library_step), nor while it is queued, stopped or interrupted (no setup work happens then; recorded as an orchestrator decision for the owner). Implement as an accumulated active-setup total persisted on the job record (e.g. optional `setup_ms?: number` on Job in jobStore.ts, absent on old records = 0) plus an in-memory start of the current active segment; a segment ends when the job starts waiting for the owner or the chain otherwise pauses, and a new one starts when owner action resumes the chain. Exact field and helper names are your choice; keep it small.
4. When it is checked: before every model call in the setup chain (questions, proposal, scenario review, step definitions, step-definition review - before the FR82 swap too), and right after each such call returns before anything else uses its reply. A model call already in flight is never aborted. If the limit is passed at a check: no further model call is made, the job becomes stuck, and the chain returns. (A long model call that returns after the limit therefore makes the job stuck at the latest when it returns.)
5. Stuck shape: `job.stuck = { reason: "Setup took longer than N minutes", failing_check: null, output: "Setup took longer than N minutes, during <stage>.", steps_tried: [] }` where N is the setting in minutes (30 by default; format like FR71's budget message, `${ms / 60000}`), and <stage> is a plain-words label of the setup step it was in, e.g. "the clarifying questions", "the scenario proposal", "the scenario review", "the step definitions", "the step-definition review", "the red gate" (pick labels that match the steps; record the list in your return). Set via markStuck so the "stuck" event carries the same reason; `waiting_for = null`. `job.stage` stays what it was (e.g. "checking" after approval, null before). If the FR82 swap had moved to the review model, the job model must be restored as the existing finally blocks do. The branch and worktree, if they exist, are kept (do not remove them).
6. FR71 is unchanged: runJob's budget start, pause accounting and messages must not change. Setup time must not reduce the job budget.

New tests required (new file server/src/http/jobsSetupLimit.test.ts, through the server API - POST/GET /v1/jobs and the existing answer/approve routes - with a fake clock in taskLimits and a scripted fake Ollama whose replies advance the fake clock to simulate long calls):
- AC1 (a): a job whose pre-approval setup passes 30 minutes (e.g. scenario-review calls each advancing the clock 11 minutes) becomes stuck with stuck.reason exactly "Setup took longer than 30 minutes", stuck.output naming the stage, and the fake Ollama receives no further request after the call in flight returns (count requests).
- AC1 (b): the same after approval, in the step-definition stage (e.g. step-definition writer replies that advance the clock), and the worktree/branch still exist on disk.
- AC1 (c): the server setting is honoured: with setupLimitMs = 10 minutes the reason says "10 minutes" and it trips earlier; default is 30 when not set (assert MAX_SETUP_MS === 30 * 60 * 1000 and a default-configured job trips past 30 minutes).
- AC3 (a): a job that waits 2 hours (fake clock advanced by 2 h) for an answer to its clarifying questions and also waits for approval, with about 10 minutes of setup work in total, is not stopped and reaches planning (or the first task) normally.
- AC3 (b): FR82 model-swap time counts: with the step-definition review enabled and the fake Ollama's model load/swap path (see jobsReviewModel.test.ts for how the swap is faked) advancing the clock past the limit while no reply itself is slow, the job becomes stuck on the setup limit.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/jobModel.ts, server/src/jobs/jobStore.ts, server/src/index.ts
- server/src/http/jobsLadder.test.ts, jobsRedGate.test.ts, jobsChecks.test.ts, jobsScenarioReview.test.ts, jobsReviewModel.test.ts (patterns, and regression)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobModel.ts
- server/src/jobs/jobStore.ts (only the optional setup-time field on Job, with a doc comment)
- server/src/index.ts (only the setting's documentation and wiring)
- server/src/http/jobsSetupLimit.test.ts (new)
- .harness/evidence/M51zzk/T1-red.log (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit existing tests; if an existing test fails because of this change, stop and report it with the failure rather than editing it.
- Red first: write jobsSetupLimit.test.ts, run it against the unchanged production code, save the command and its failing output to .harness/evidence/M51zzk/T1-red.log. Then implement until green.
- Fake clock and scripted fake Ollama only. No live Ollama, no server restart, no launchctl, nothing on the live Mac.
- Focused tests only, foreground, each command under 10 minutes. NEVER run the full server suite (`bun test` with no file list) and never run anything in the background.
- Do not commit; do not git stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsRedGate.test.ts src/http/jobsChecks.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewModel.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary (including the stage labels and the field/helper names you chose)
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
