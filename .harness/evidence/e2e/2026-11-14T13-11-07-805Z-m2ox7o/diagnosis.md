# Diagnosis: e2e-front-end-screen, run 2026-11-14T13-11-07-805Z-m2ox7o

## Where it went wrong

The early stages all worked. The feature's questions were answered (React, Tailwind CSS, log to the console). The three-job plan and the feature checks were made and approved at 13:30:05. Job 1 ("Basic screen layout", job 71a068fb-…) was created. It asked one question, which the runner answered. Its scenarios went through two reviews. The objections the reviewer raised in the second review were set aside by the FR217 rule (only the menu's one Given step was objected to). The job was then approved at 13:34:21.219 (event `approved`, "proposal 1; queued").

After that nothing happened. The job stayed in state `queued` from 13:34:21 until the runner gave up at 14:19:24. It had `worktree: null`, `work_started: false`, `stage: null`, and no event after `approved`. There was no `ollama_version_checked`, no `start_refused` and no `stuck`. The feature stayed `running` with "job 1 of 3". The owner's real server stayed idle the whole time (report.md), so this is not a busy-real-server stall.

The fault is in starting a queued job: the job queue / pre-start step (`JobScheduler.kick` → `JobService.beginJob` → `startAfterVerdict`). It is not in questions, scenarios, planning or tasks.

## Why

This is a code fault, not a bad model answer. Every model reply in this run was valid and was handled.

An approved job leaves `queued` only through `JobScheduler.kick()` (server/src/jobs/jobQueue.ts). `approve()` calls `kick()` right after `scheduler.add(job)` (server/src/jobs/jobs.ts ~1580-1607). If the job did not start, one of three things held it. All three do so silently: the job record gets no event and the API reply has no field saying what it is waiting for.

1. **Another job on the test server held the queue.** The queue is shared by every project on the server. `holdsQueue` treats any job that is `running`, `interrupted`, `stopped`, or waiting for a package, library-step or task-question answer as holding the queue. An `interrupted` or `stopped` job holds it until someone resumes it or throws it away (FR75/FR73). Nothing in this run will ever do that. The test server was restarted the driver's way at 13:11, and that restart turns any job left `running` into `interrupted`. The runner's clean-up (`moveAside`, server/scripts/test-server.ts) only moves this project's own leftovers. Jobs of other projects stay, including ones from earlier loop runs of other features. So one leftover job from anywhere stops every later run's first job without a word.
2. **The pre-start check never finished.** With a job model config or a version gate, `beginJob` sets `gating` and puts `startAfterVerdict` on the job's chain. That calls `verdictToStart()`, which awaits `models.installedModels()` and `versionGate.verdict()` with no time limit. If either never returns, `gating` stays set. The job stays `queued`, and `starting()` stays true, which blocks the whole queue. The same happens if the job's chain is still stuck behind an earlier step, such as the scenario-review tail that loads the job model back in.
3. **A feature model call was still counted as pending.** `starting()` is also true while `featureCallsPending > 0`. The last feature call ended at 13:30:43, and its `finally` block lowers the count and kicks the queue. A leak there is less likely, but it would look exactly the same.

The saved records cannot tell these three apart: the job and feature replies in requests.jsonl are cut at 2000 characters, and the other jobs on the test server are not among the inputs. The first one fits best. A 45-minute "no change" stall in the jobs stage, with the first job never starting, is just what a leftover queue-holding job on a long-lived test server would cause. That is a gap in the code either way: a queued job can wait forever, and neither the server nor the runner says why.

## Proposed fix

These are code fixes only. No prompt change is needed, because no model answer was at fault.

1. **Say what holds the queue (server, jobQueue.ts / jobs.ts).** Make `JobScheduler` return a reason when `kick()` does not start the earliest queued job. The reason is one of: "job <id> (<project>) is <state>", "the start check for job <id> has not finished", or "a feature model call is in progress". Record it once on the waiting job as an event (`waiting_to_start`, with that reason as detail), and record it again whenever the reason changes. Show it in the job reply as `waiting_to_start_because`. A stall then names its own cause.
2. **Put a time limit on the pre-start check (jobs.ts `verdictToStart`).** Race `installedModels()` and `versionGate.verdict()` against a fixed timeout (for example 2 minutes). If time runs out, return `{ ok: false, reason: "The start check did not answer within … ; the job was refused." }`. The job then goes `stuck` with a reason through the existing `start_refused` path, instead of hanging, and `gating` is always cleared. Add a test with a never-resolving version gate: the job becomes `stuck` and the next queued job starts.
3. **Check for leftover queue holders before the run starts (runner, server/scripts/e2e-runner.ts).** After the server starts and before the project is created, GET /v1/jobs on the test server. If any job of any project is `running`, `interrupted`, `stopped` or waiting for a package, library-step or task-question answer, fail the run at once. Use a plain reason that names the job and its state ("the test server was not cleared: job … of project … holds the queue"), rather than waiting 45 minutes. A broader alternative is to have the fresh-run clean-up move aside every project's queue-holding jobs on the test server. That is safe because the test server is not the owner's.
4. **Stall message (runner).** When the 45-minute no-change limit is hit and the current job is `queued`, put the new `waiting_to_start_because` text from fix 1 into report.md's "server's reason".

Fixes 1 and 3 will show which of the three causes it was on the next run. Fix 2 removes the hang. Fix 3 removes the leftover-job cause.
