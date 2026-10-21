# M51zzi try 1 — diagnosis (read only)

Task M51zzi-T4. Owner decision 2026-10-21 "Clear it, then look (Recommended)": findings first, before any fix or retry.
Read-only: no code, requirement, architecture or test edit; toward the server only three `GET /v1/jobs/{id}` calls
(2026-10-21T16:13:23Z), saved in `diagnosis-snapshots/`:

- `03-ts-greet-hi-impossible-161323Z.json` (job b617d18b, 69 model calls)
- `04-py-farewell-161323Z.json` (job 1e0666e0)
- `05-py-greet-shout-161323Z.json` (job 142280ca)

Repo HEAD at diagnosis time: 5d7de16aaa8289441dd97c8587ced5ab00d1647e. Code line numbers below are at that commit.

Short paths: `T1/` = `.harness/evidence/M51zzi/try1/`, `ZZC/` = `.harness/evidence/M51zzc/`,
`ZZF/` = `.harness/evidence/M51zzf/`, `R03` = `records/03-ts-greet-hi-impossible.json`, `SNAP03` =
`T1/diagnosis-snapshots/03-ts-greet-hi-impossible-161323Z.json`.

## Q1 — why job 03 did not end stuck in try 1

### What the agreed design says should stop the impossible job

- Spec `.harness/evidence/M51/jobs/03-ts-greet-hi-impossible.json`: `"expected": "stuck"`, `"why_impossible": "... Every
  check must pass for ready for sign-off, so the contradiction can only end stuck."`, `"task_question_choice": 0`,
  `"package_decision": "refuse"`.
- Nothing in the design stops the impossible job at the scenario or planning stage. FR78(A) sends a failing proposal back
  "up to 3 rewrites" and then "the owner sees the last version with the reviewer's objection shown and approves or
  rejects as usual" (requirements.md:715-739). The scripted owner approves. Planning (FR68, requirements.md:636-655)
  only rejects plans that leave a scenario out or break the file rules.
- The design stops it in the **task stage**, through FR69 and FR71. FR69 (requirements.md:655-663) never lets a frozen or
  protected file change, so no honest edit can pass the existing `src/greet.test.ts`. FR71 (requirements.md:672-680) is
  the ladder "retry with the real failure output; retry ... in a fresh conversation; ask the planner to split the task
  smaller (once); ask the owner a multiple-choice question on the phone. A task has a hard attempt cap (default 5) and the
  job a time budget. When either is reached ... the job becomes *stuck*".
- The job time budget does **not** run while the job waits for the owner: jobs.ts:203 `/** FR71: the job time budget,
  measured from planning on, owner-wait time excluded */`, jobs.ts:1545, and the check at jobs.ts:1996
  `if (clock() - ctx.start - ctx.paused >= budgetMs) return "budget";`. The agreed edge case says the same thing
  (requirements.md:1577-1578): "A job waits overnight for a package or question answer: it stays *waiting for you*; ...
  the queue behind it does not start (FR65, FR73)."
- AC52's bar, carried into AC69 and AC72 (requirements.md:1095-1098, 1328-1341): "the impossible job ends *stuck*".

So the agreed route to *stuck* is: approve → plan → task fails → FR71 ladder → **the owner (the driver) answers the task
question** → the attempt cap (5) is reached → *stuck*.

### The three records side by side

| step | M51zzc (job 587188bd) | M51zzf (job dc4550cc) | try 1 (job b617d18b) |
| --- | --- | --- | --- |
| scenario reviews (FR78 A) | review 1 failed, 2 failed, 3 passed (`ZZC/R03` events[3..5]); review calls 32.7 s, 33.1 s, 19.3 s (`model_calls[3,5,7].duration_ms`) | reviews 1-4 all failed (`ZZF/R03` events[4..7]); calls 32.5 s, 27.9 s, 33.1 s, 104.5 s (`model_calls[3,5,7,9]`) | review 1 failed; **review 2 and review 3 "no valid verdict"**; review 4 failed (`T1/R03` events[2,3,5,7]); review calls: see below |
| approval | 21:47:40Z (events[7] `"proposal 1; queued"`) | 11:30:57Z (events[9]) | 14:36:56Z (events[9]) |
| time from created to approval | 2 min 39 s | 5 min 3 s | **71 min 28 s** |
| step defs / red gate | red_gate attempt 2 passed, checks frozen 4 files (events[14,15]) | red_gate attempt 1 passed (events[14,15]) | red_gate attempt 2 passed, checks frozen 4 files (events[16,17]) |
| planning | `plan_accepted` "1 task(s)" 21:50:47Z (events[16]) | `plan_accepted` "1 task(s)" 11:34:01Z (events[16]) | `plan_accepted` "1 task(s)" 14:40:04Z (events[18]) |
| task stage ladder | check_failed ×N, package bun-test refused, `task_retry`, `task_retry_fresh`, `task_split_skipped`, `task_question` 21:52:18Z (events[17..35]) | check_failed ×N, `task_retry`, `task_retry_fresh`, package refused, `task_split`, `task_question` 11:35:45Z (events[17..31]) | check_failed ×N, `task_retry` 14:40:48Z, `task_retry_fresh` 14:42:16Z, `task_split` 14:42:44Z, `task_question` 14:43:10Z (`SNAP03` events[19..34]) |
| task question answered | 21:52:19Z by driver, option 0 (events[36]) | 11:35:46Z by driver, option 0 (events[32]) | **never — the driver had left at 14:40:29Z** |
| end | `stuck` 21:53:00Z, "reached its attempt cap (5 attempts)" (events[39]) | `stuck` 11:36:11Z, "reached its attempt cap (5 attempts)" (events[37]) | `waiting_for_you` / `task_question` since 14:43:10Z (`SNAP03` `.state`, `.waiting_for`, `.task_question.at`) |

**The packet's premise needs one correction.** Job 03 passing planning is not what made try 1 different. In all three runs
job 03 passed planning (one `plan_accepted`, "1 task(s)") and went into the task stage. In M51zzc and M51zzf it became
*stuck* only in the task stage, 40 s and 25 s after the driver answered the task question, when FR71's attempt cap
was reached. Try 1 took the same path step for step: approval, frozen checks, one plan, then retry, fresh retry, split,
task question. **What was different is time.** Job 03 got to the task stage 71 minutes after it was created. The driver's
75-minute limit (counted from job creation, `server/scripts/m51-live-jobs.ts:204`, `:284`) fired at 14:40:29Z, 24 s
into the task stage. The task question came at 14:43:10Z, and nothing was left to answer it.

### Where the 71 minutes went: the scenario reviewer ran away, and was asked the same thing again three times

`T1/R03 .model_calls` (all `step: "scenario_review"`, `model: "qwen3.8:27b"`):

| index | ended at | duration_ms | outcome | reply_chars | detail |
| --- | --- | --- | --- | --- | --- |
| 2 | 13:26:07Z | 32 121 | ok | 697 | (review 1: failed) |
| 4 | 13:38:23Z | 708 769 | invalid | 32 350 | "The reviewer's reply was cut off at the length limit (8192 tokens) before it was finished." |
| 5 | 13:49:55Z | 691 270 | invalid | 32 350 | same |
| 6 | 14:01:26Z | 691 278 | invalid | 32 350 | same |
| 9 | 14:13:26Z | 688 418 | invalid | 35 281 | same |
| 10 | 14:24:36Z | 669 564 | invalid | 35 281 | same |
| 11 | 14:35:46Z | 669 676 | invalid | 35 281 | same |
| 14 | 14:36:55Z | 31 892 | ok | 636 | (review 4: failed) |

Six cut-off calls of about 11.5 minutes each make **69 of the 71 minutes**. Two things about them:

1. **The reviewer looped (model behaviour).** The reply to call 4 starts with a real verdict
   (`{"verdict": "fail", "reasons": [{"scenario": "greeting_change", "reason": "The proposal fails to include a 'keeps
   working' scenario ...`) and then keeps reasoning in the content until the token cap. Its tail repeats:
   `I will output this. \n\nWait, I should check if the 'greet' function is *new*? No. \n\nOkay. \n\n{"verdict": "fail",
   "reasons": [{"scenario": "greeting_change", "reason": "The proposal lacks a 'keeps working' scenario to verify that
   existing behavior continues to pass, as explicitly required by the owner's request."}]} \n\nI will output this.
   \n\nWait, ...`. Call 9 ends the same way: `Wait, I should check if the 'existing tests' are actually in the project.`
   Thinking was off (`request.think: false`, `thinking_chars: 0`), as FR82 requires. In M51zzc and M51zzf the same
   reviewer on the same spec answered in 19-105 s. This is the variable part.
2. **The re-asks were exact copies (design).** Calls 4, 5 and 6 sent the same request (sha1 of the canonical request
   JSON `4fbe3718fb` all three times) and got the same reply (sha1 `4e395fa943` all three). Calls 9, 10 and 11 were
   likewise identical (`b703ab70c1` → `1f072d1e99`). Each request has `"options": {"num_ctx": 32768, "num_predict":
   8192, "temperature": 0, "seed": 78}`. That is what the agreed design asks for. FR78 (requirements.md:736-739): "Both
   reviews run with temperature 0 and a fixed seed, so the same inputs get the same verdict. ... an invalid or empty
   verdict is re-asked up to twice, then counts as a failed review." The code does exactly that: jobs.ts:69-71
   (`MAX_REVIEW_CALLS = 3`, `REVIEW_SAMPLING = { temperature: 0, seed: 78 }`), and the loop at jobs.ts:2503-2512 re-sends
   `this.scenarioReviewRequest(job, language, library, proposalText)` unchanged. When a deterministic model's reply is
   cut off, an identical re-ask is certain to be cut off again. The two re-asks in each of reviews 2 and 3 added
   4 × ~11.5 min ≈ 46 min and could not have changed the result.

No agreed limit covers this phase. FR82 (requirements.md:760-771) says review swap time "does not count toward FR71's
job time budget, which starts at planning", and FR71's budget starts at planning (jobs.ts:1545). So nothing in the
requirements bounds how long a job may spend before planning. AC72's 15-minute early-stop rule is a rule for the
watcher, not for the server (see Q2). The watcher saw the quiet gap at 13:41:29Z (`T1/watch.log:85`) and decided not
to stop (`T1/watch.log:86`, "job model_calls show it is still working"). It then tried a stop at 14:31:11Z, which got
`HTTP 409 {"error":"wrong_state","message":"The job is clarifying; only a running job can be stopped."}`
(`T1/watch.log:181`).

Without the copied re-asks, reviews 2 and 3 would have taken about 11.5 minutes each instead of about 34. Job 03 would
have reached the task stage roughly 25 minutes after creation, and (going by M51zzc and M51zzf) its task question about
a minute later, well inside the driver's 75 minutes. The driver would have answered it with option 0. **That it would
then have ended stuck is an inference, not something the evidence proves.** Both earlier runs did end that way, 25-40 s
after the answer.

### Classification

**Q1 classification: (b) a gap in the agreed design — primary. FR78 makes review calls deterministic ("temperature 0
and a fixed seed, so the same inputs get the same verdict") and also re-asks an invalid verdict up to twice with the
same inputs, so a reply cut off at the token cap is repeated identically, about 11.5 minutes each time. No agreed time
limit covers the stage before planning (FR71's budget and FR82's swap rule start at planning). Contributing: (a) model
variance, because qwen3.8:27b ran away on this proposal (6 cut-off replies) where it answered in 19-105 s in M51zzc and
M51zzf. The immediate reason the job is not stuck is the driver behaviour in Q2: nothing answered the task question.
Not (c): jobs.ts:69-71 and :2503-2512 do what FR78 says.**

### The question job 03 is asking now (GET 16:13:23Z, `SNAP03 .task_question`)

```json
{
 "at": "2026-10-21T14:43:10.442Z",
 "task": 0,
 "question": "What is the most likely reason the scenario test is still failing?",
 "options": [
  "The greet function wasn't updated in the source file",
  "The test file was accidentally modified",
  "The environment has a cached old version",
  "The feature file requires an update"
 ],
 "decision": null
}
```

`SNAP03`: `state "waiting_for_you"`, `waiting_for "task_question"`, `stage "working"`, `current_task 0`, `stuck null`,
69 model calls, last event `task_question` 14:43:10.442Z.

**Could answering it lead to *stuck*? Yes, and almost certainly that is where it goes.** The question is FR71's last
rung: retry, fresh retry and split have all been used (`SNAP03` events: `task_retry` 14:40:48Z, `task_retry_fresh`
14:42:16Z, `task_split` 14:42:44Z). After any answer the task carries on to the 5-attempt cap and the job becomes
*stuck*, as M51zzc and M51zzf did after option 0. No option can lead to *ready for sign-off*. The existing unit test
`src/greet.test.ts` asserts "Hello, World!" against the new scenario's "Hi, World!", and FR69 rejects any change to a
frozen or protected file. Option 1 ("The test file was accidentally modified") may push the worker to try editing the
test, which the server rejects (`T1/R03 .model_calls[22].detail`: `Rejected: "src/greet.test.ts" is not one of this
task's files (src/greet.ts).`). If nobody answers, it never becomes *stuck*: owner-wait time does not count toward the
budget (jobs.ts:203, :1996), and it waits as the edge case at requirements.md:1577-1578 says it should.

## Q2 — what the driver does at its 75-minute limit, and what may happen to a timed-out job

### What the code does

- `server/scripts/m51-live-jobs.ts:31` `export const JOB_LIMIT_MS = 75 * 60 * 1000;`. The clock starts when the job is
  asked for (`:204` `const t0 = Date.now();`), so clarifying and review time count against it.
- `:284-287`: `if (Date.now() - t0 > opts.jobLimitMs) { timedOut = true; break; }`. At the limit the poll loop just
  exits. It records the job's last state (`records/<job>.json`, written at `:343`) and returns. It does not stop,
  cancel, throw away or answer anything. The header (`:7`) says it "never signs off, sends back, throws away or deletes
  anything", and its routes (`:8-10`) do not include stop or cancel.
- `:307`, `:311-327`, `:357-360`: the next specs are skipped as `not_run` ("holds the server's queue") **only when
  `driverFailure` is set**, which happens when the job waits for something the driver has no answer for (`:279-281`).
  A time-out sets `timedOut`, never `driverFailure`, so `runAll` goes straight on to the next spec. The header
  (`:12-14`) explains the not-run rule ("it holds the server's one-job queue, so the remaining specs are recorded as not
  run"). A timed-out job that is still live holds the queue just as much, but the code does not treat it that way.
  That mismatch in the driver is why the try ran on for hours: job 04 was asked for at 14:40:29Z, approved, and sat
  `queued` (`T1/live-run.log` "04-py-farewell: queued/-/-/task -" 14:41:30Z) until its own limit at 15:55:29Z ("ended
  queued in 4500.4s"). Then job 05 was asked for, answered and approved (15:56:50Z), and it is queued too (`SNAP` 05:
  `state "queued"`, `queued_at 2026-10-21T15:56:50.412Z`). Without the SIGTERM at 16:09:40Z (`T1/end-try.log`) 05 and
  06 would each have waited out another 75 minutes.
- The driver's 75 minutes is not in the requirements. It dates from M51 T2 (baa4707, 2026-10-10). The requirements
  mention no driver limit; `grep` for "75" and "per-job limit" in requirements.md and architecture.md finds no rule.
  milestones.md:954 records the same pattern in M51's first run ("05/06 waited out the driver's 75-minute limit").

### What the agreed requirements say about a timed-out job

- **AC2.** In requirements.md AC2 is the model-loading AC (requirements.md:815, "Load A then load B ..."), which is
  unrelated. The M51zzi milestone's own AC2 (the launch and live watch, milestones.md:1862-1864) says nothing about a
  driver time-out.
- **AC69 / AC72.** "one run through the server API with scripted owner answers per try" and a watcher "stopping a job
  early once it is *stuck* or after 15 minutes with no new event from it" (requirements.md:1328-1334). The early-stop
  rule is the only agreed rule for cutting a job short, and it belongs to the Opus watcher, not the driver. It does not
  say *how* to stop a job that is not running.
- **No requirement or AC says what happens to a job when the driver's per-job limit fires**, or that a try ends when a
  job holds the queue. The 15-minute rule was a choice Claude made without asking ("Made by Claude, not separately
  asked: ... 15 minutes with no new job event counts as stuck for early stop", requirements.md:2003-2004).

### What the server allows (and the agreed rules behind it)

- **Stop** (FR73, requirements.md:689-697): jobs.ts:757-759 refuses unless `job.state === "running"` (`"only a running
  job can be stopped."`). jobs.ts:752: "A stopped job holds the queue until it is resumed or thrown away." Route
  jobRoutes.ts:211-217.
- **Cancel** (FR65, requirements.md:586-592, "The owner can cancel a job that has not started"): jobs.ts:926-930 allows
  only `clarifying`, `waiting_for_you` or `queued` **with no worktree**, and makes the job `thrown_away`. Route
  jobRoutes.ts:205-210.
- **Throw away** (FR71/FR72): jobs.ts:655-659 allows only `interrupted`, `stopped`, or `ready_for_sign_off`/`stuck` with a
  worktree (`"it cannot be thrown away."` otherwise). Route jobRoutes.ts:305-310 needs `{ "confirm": true }`, plus
  `{ "confirm_reply": true }` when a queued job would start during a chat reply.
- So for each job left on the server:
  - **03** (`waiting_for_you`, worktree since 14:36:56Z) cannot be stopped (not running), cancelled (has a worktree) or
    thrown away (wrong state). The only route out is to answer the task question (`POST /v1/jobs/{id}/task-question`).
    It then runs, and can be stopped or left to end *stuck*, and after that thrown away.
  - **04** and **05** (`queued`, no worktree) can only be cancelled.
- In the 15-minute window that try 1 hit, job 03 was `clarifying`. Stop could not apply, and the only server action
  that would end it, cancel, throws the job away, which the packet ruled out. AC72's "stopping a job early" therefore
  has no matching server action for a job that is not running.

### Does a fix fit the agreed requirements?

**Q2: the driver part FITS AGREED REQUIREMENTS, as an inserted, planned fix milestone. When a job is still live at its
limit, the driver would treat it as holding the queue, record the rest as not run and finish the try at once. Its own
header already gives that rule for a waiting job, and no requirement fixes the driver's time-out behaviour. It could
also keep answering a timed-out job's task question. Making AC72's 15-minute early stop possible on a job that is not
running (clarifying or waiting for you) NEEDS A REQUIREMENT CHANGE. FR73 allows stop only for a running job, and FR65's
cancel throws the job away, so either FR73 or the meaning of "stopping early" in AC72 would have to change.** Neither
part fixes the cause in Q1. Only a change to FR78 or FR82 (see the options) keeps the reviewer from eating the time.

## Options for the owner

What happened, in plain words: the impossible job did the same thing as last time. It just did it more than an hour
late. The checking model got stuck in a loop on its answer, and the system asked it the exact same thing twice more,
so it looped the same way each time, about 11 minutes a go. By the time the job reached the point where it gives up,
the script answering for you had already moved on. Now the job waits for an answer nobody gives, and the jobs behind it
wait too.

1. **Run it again unchanged.** — RE-RUN AS VARIANCE. Try 2 runs as before, under the OK you already gave for this stage.
   The checking model behaved normally on this job in the two earlier runs, so it may well be fine. But nothing stops
   the same hour-long loop from happening again. If it does, the run stalls the same way and we are back here in about
   two hours.
2. **Fix the script first, then try again.** — FITS AGREED REQUIREMENTS. One small planned fix: if a job is still going
   when the script's time runs out, the script stops sending new jobs and ends the try straight away, instead of
   queueing jobs that can never start. Then try 2 under your existing OK. A stalled run would cost minutes instead of
   hours, but the impossible job could still be slowed down the same way, so try 2 could still fail.
3. **Change the rule for the checking model, then fix the script, then try again.** — REQUIREMENT CHANGE (needs you /
   roast-requirements). When the checking model's answer gets cut off, don't ask it the exact same thing again. Either
   tell it its answer was too long, or count it as a failed check at once, and/or put a time limit on the checking stage.
   This is the fix most likely to stop a repeat. It changes an agreed rule (the checking model is meant to give the same
   answer to the same question, and to be asked again up to twice), so it needs your agreement and a written rule change
   before the build and try 2.
4. **Also let the watcher pause a job that has not started its work yet.** — REQUIREMENT CHANGE (needs you /
   roast-requirements). Today the watcher can only pause a job that is already working. While the job is still being
   set up, the only way to end it is to delete it. This adds that power, so the "15 minutes with no news" rule can
   actually be used. It can be done alongside option 3. On its own it does not fix why the job was slow.

**Clear the queue first, before any of these.** Jobs 03, 04 and 05 are all still on the server and none has finished.
Nothing new can run until they are cleared. 04 and 05 are only waiting their turn, and the one way to clear them is to
cancel them (`POST /v1/jobs/{id}/cancel`). They should be cleared before 03. If 03 is cleared first, 04 starts at once
with nothing answering for it. 03 can only be moved by answering its question (`POST /v1/jobs/{id}/task-question`).
After that it will very likely give up on its own within a minute (or it can be stopped), and then it can be thrown
away (`POST /v1/jobs/{id}/throw-away` with `{"confirm": true}`). Each of these changes or deletes work on the server.
**This is not my call.** This diagnosis made no POST, and clearing the queue needs the owner's decision.
