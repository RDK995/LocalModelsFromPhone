# Diagnosis: 2026-11-08T07-38-26-452Z-z6mkfx

## Where it went wrong

The feature part went through cleanly: two question rounds, the plan, the checks (second try), the plan approval and the request rewrite for job 1 all finished. Job 1 (`990063cb-1c95-488b-be28-d48683b6614f`, "Build the App component and CSS") was then created, and its first step, the job's own clarifying questions (`askQuestions` in `server/src/jobs/jobs.ts`), asked three questions:

1. Which package manager (npm / yarn / pnpm), suggested npm.
2. Which format for the Vite config (JavaScript / TypeScript with defineConfig), suggested TypeScript.
3. Which React render call (createRoot / legacy render), suggested createRoot.

The job went to `waiting_for_you` / `waiting_for: "answers"` at 07:50:07. The runner's `tendJob` (`server/scripts/e2e-runner.ts`, around line 381) only handles `waiting_for` "package" and "approval". Anything else fails the run at once with "is waiting for answers, which the runner does not answer". No work started. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Why

The server did what it is built to do. A feature job is allowed to ask its own questions (`featureRetryKeepsChecks.test.ts` expects that a remade feature job does), and the owner would answer them in the app. The gap is in the test runner. It answers the feature's question rounds (`chooseAnswers`) and package requests (FR144), but not a job's question round. Until now that gap stayed hidden because the job model did not ask questions for feature jobs.

The trigger is the model's answer. This run is the job-model trial: the questions step ran on `qwen3.6:35b-a3b`, with `think: false`. Even with the full handoff note (framework, styling and test tool already decided by the owner), it asked three questions that don't need asking. The starter kit already has its package manager, and the other two have one obvious answer, which it marked as suggested itself. So the new model asks more than the old one did, and the runner has no way past a job question round.

## Proposed fix

Code fix in the runner (deterministic, no prompt change):

- In `tendJob` in `server/scripts/e2e-runner.ts`, handle `job.waiting_for === "answers"`. Answer each shown question once per job by posting `POST /v1/jobs/<id>/answers` with `{ answers: [{ question: n, option: k }] }`, where `k` is the option marked `suggested: true` (or option 0 if none is). That is what the owner would most likely pick. Keep a `answeredJobQuestions` set keyed by job id and question count so a stale read never answers twice. Write a line to the runner log and a "Job questions" section in report.md listing each question and the option picked, the same way package answers are reported (FR144).
- Add a runner test next to `e2e-runner-package-answers.test.ts`. A stub job waits for answers with a suggested option that is not the first. The runner must post that option exactly once, and the run must carry on to approval.
- Optional, separate decision for the app itself (not needed to unblock the loop): a feature job could skip its own question step, because the feature's question rounds already gathered the owner's answers. This would change owner-visible behaviour and an existing test that expects a remade feature job to ask, so it needs the owner's word. It is not part of this fix.

A prompt change ("ask none when the handoff note already answers it") is not proposed. The runner gap exists whatever the model does, and closing it in code removes this failure class for every job model.
