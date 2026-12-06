# Diagnosis: run 2026-11-11T10-38-00-935Z-t3w504

## Where it went wrong

The questions, scenarios and plan stages all finished; the owner's real server stayed idle the whole run. The run stopped inside the first job (1c44f603), on task 1 ("Create React entry point and App component…"), during the work stage.

- Attempts 1–3 failed the red check: the test did not import `src/main.tsx` / `src/App.tsx`.
- The task was then split (11:05:51). The new task 1 got its attempt with a fresh conversation, capped at `MAX_TASK_TURNS = 12` (`server/src/jobs/jobModel.ts:56`). The worker used those 12 turns like this:
  1. wrote `src/main.test.tsx`
  2–7. **six `add_package` turns** for @testing-library/react, @types/bun, react, react-dom, @types/react and @types/react-dom. The owner had already allowed every one of these earlier in the same job, but they were lost when the worktree went back to the last commit for the fresh retry.
  8. unit check (failed, as red wants)
  9. finish → red passed (11:06:15)
  10. wrote `src/App.tsx` (lint + typecheck passed)
  11. wrote `src/main.tsx` (lint + typecheck passed)
  12. unit check → **`bun test src/main.test.tsx` exited 0, "1 pass 0 fail"** (11:06:24)
- That was the last turn. The loop in `server/src/jobs/jobs.ts:3432` ended and returned `did not pass its checks within 12 turns` (`jobs.ts:3696`) without running the task's checks. So the code that already passed was thrown away as a failure. The server then asked the model for a task question ("write the files by hand or use a scaffolding tool?"), which makes no sense here. The runner does not answer task questions, so the run stopped with the job waiting on that question.

## Why

This is a code fault, not a bad model answer. The worker did the right thing at every step, and its green code passed the protected test on turn 12. Two things in the server's work loop combined to make it fail:

1. **A passing green unit check on the last turn is never turned into a finish.** The finish checks (`checkTask` + `guardAndCommit`) only run when the worker sends `finish`. When the turn cap is hit right after a unit check that passed in the green stage, the loop just runs out. The run comes one turn short of a done task.
2. **Fresh retries and splits make the worker request again packages the owner already allowed.** The fresh-conversation retry and the split both reset the worktree to the last commit. That reset drops the earlier installs and the package.json changes, so the worker spends half its turn budget (6 of 12) asking for the same six packages again. Each of them is auto-allowed, and the server re-installs the matching pair partners anyway. In this run those turns are exactly why the cap was reached.

The task question that came after is a result of the turn-cap failure, not a separate cause.

## Proposed fix

A code fix, with two deterministic parts, both in `server/src/jobs/jobs.ts` (the task attempt loop around lines 3400–3700):

1. **Implicit finish on a passing green check at the cap.** When the loop is about to return the turn-cap failure, run the same path a `finish` would run (`domPreloadForTest` → `checkTask` → `guardAndCommit` → recordStage green passed → refactor) once, but only if the stage is green and the worker's last action was a unit check that exited 0. Run it once, and only at the cap. If those checks pass, the task is done. If not, return the turn-cap failure as today, with the check output kept in `lastCheck`. A simpler form also works: whenever a green-stage `check: unit` exits 0, run the full task checks right away, as if `finish` had been sent.
2. **Carry allowed packages across resets.** Keep a job-level list of packages the owner allowed and that installed with exit 0 (`job.package_requests` already records them). After `resetJobWorktree` for a fresh retry or a split, re-install those packages on the server, along with the DOM preload, jest-dom and tsconfig set-up they triggered, before the worker's first turn. Add one line to the first prompt naming the packages already installed. If the worker still sends `add_package` for a package that is already installed at the same version, answer it without spending a turn from the cap, i.e. don't count it against `turnCap`.

Tests: (a) a scripted worker whose 12th turn is a green `check: unit` that passes ends with the task checked and committed, not with the turn-cap failure; (b) after a fresh retry, the packages allowed in attempt 1 are present in package.json/node_modules before turn 1, and a repeat `add_package` for one of them does not use up a turn.
