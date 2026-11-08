# Diagnosis: e2e-front-end-screen run 2026-11-08T02-16-06-446Z-xf39d4

## Where it went wrong

The first job ("Create React app with header, input, and submit button", job 450a6b80) got stuck while its step definitions were being written, so the feature paused. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

The approved checks had two scenarios, both labelled "new":

1. "Static layout renders header, input, and submit button": render App and look for the h1, input and button.
2. "Project typechecks successfully with static layout": run the project's typecheck command and expect it to succeed.

The four step-definition attempts went like this:

- Attempt 1: typecheck failed (`err` is of type `unknown`).
- Attempt 2: passed the file checks, but the step-definition review refused it because the Then steps just called `assert.fail`.
- Attempt 3: typecheck failed (`react` and `react-test-renderer` not found).
- Attempt 4: passed the file checks and the review. Then the red gate ran, the only time it ran in this job. Scenario 1 failed correctly ("tree not captured"). Scenario 2 **passed**, and a "new" scenario has to fail before the work is done.

Attempt 4 was the last one allowed (`MAX_STEP_DEFINITION_ATTEMPTS`), so the job was marked stuck with failing check `red_gate`.

## Why

Scenario 2 can never fail before the work. The untouched starter project already passes its own typecheck: `tsc --noEmit` passes with no errors, and nothing in the starter refers to `src/App.tsx` or `src/main.tsx`. So "the typecheck command succeeds" is already true. It is a "keeps working" behaviour that was wrongly labelled "new". No honest step definition can make it fail first. Its Given ("the files exist with the static layout") was written as an empty no-op. An honest version that checked the files would fail as an impossible starting step, which M63zzi/FR155 already treats as a Given/When error, not a proper fail. So the label was the problem, not the step code.

The model caused the wrong label: the proposer wrote it, and the scenario reviewer pushed for it (in review 2 the reviewer insisted a typecheck/build scenario be "new" because the app "does not yet have this structure").

The code made it fatal. The server already has a mislabel path (FR67): it sends the checks back and sets the scenario to "keeps working" when it "passed before the work although marked new". But that path only starts when the same sign shows on **two red-gate runs in a row** (`lastSigns` streak in `server/src/jobs/jobs.ts`, around line 1747). Attempts 1–3 never reached the red gate: two failed typecheck and one failed the review. So the first and only red-gate run fell on the last attempt, the streak could never form, and the job went stuck on an attempt-count limit. The red gate had shown the real problem plainly.

## Proposed fix

Code fix (deterministic). Two parts, either of which alone would have saved this run:

1. **A mislabel sign on the last attempt counts on its own.** In the step-definition attempt loop in `server/src/jobs/jobs.ts`, take the case where the red-gate run on the final attempt fails only with "new passed" signs. Every other "new" scenario failed properly, and there were no Given/When errors. In that case, do not mark the job stuck. Take the existing FR67 mislabel send-back path: record the send-back, set those scenarios to "keeps working" (`settledKeepsWorking` / `applySettledLabels`, with `SETTLED_LABEL_WHY`), and let the job go on. The two-in-a-row rule exists so that one bad step file cannot relabel a scenario. On the last attempt there is no next run to confirm the sign, and a pass on the untouched code is direct evidence anyway. The send-back stays within the existing cap on mislabel send-backs per job.

2. **Settle whole-project-command scenarios before any step code is written.** When proposed checks are approved, look for a "new" scenario whose When step runs the project's own typecheck, build or lint command and whose Then step only expects success. Run that command once on the untouched worktree (the server already knows these commands, `commands.typecheck` etc.). If it already passes, set the scenario's label to "keeps working" in code (the same settled-label marking and owner note as above). This removes the failure class without relying on the proposer or the reviewer getting the label right.

Add a regression test for each part: (1) a red-gate "new passed" sign only on the final attempt leads to a mislabel send-back, not stuck; (2) an approved "new" scenario of the form "project typecheck command succeeds" on a starter that already typechecks is relabelled "keeps working" before the step definitions are requested.

No prompt change is proposed. The label mistake came from the model, but code can detect and correct it directly.
