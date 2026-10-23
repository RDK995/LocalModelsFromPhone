# M51zzr T4: what caused the 5 failures at the end of the batch (read-only diagnosis)

HEAD: aac24de4fe7adb541026eba0b91371ded9ef5688 (no server changes since 05a1b47). Full log: `.harness/evidence/M51zzr-T4-worker.log`.

## Bisection (4 failing files run in temporary worktrees, in the foreground; every worktree was removed afterwards)

| commit | what it is | result |
|---|---|---|
| 5291602 | baseline before the batch | 47 pass / 0 fail |
| 14fd434 | parent of dee35a4 (docs only) | 47 pass / 0 fail |
| **dee35a4** | M51zzq T1: locked-check send-back rung | 43 pass / **4 fail** (#1-#4) |
| 90aeeb2 | M51zzr T2 (= 29d3077 for server/; `git diff --stat 90aeeb2 29d3077 -- server` is empty) | 43 pass / 4 fail (#1-#4) |
| **05a1b47** / HEAD aac24de | M51zzr T1: new step-guidance examples | 42 pass / **5 fail** (#1-#5) |

Probe: in a scratch worktree at 05a1b47 (never in the main tree), I added a `console.log` of the job's events just before each failing expect. All four ladder tests show the same sequence:

```
check_failed: task 1: The scenarios check failed (bun run scenarios --name ^Shout at Ann$, exit 1).   (attempts 1, 2, 3)
task_retry / task_retry_fresh
step_definitions_sent_back: Scenario "Shout at Ann" kept failing on task 1 (attempts 2 and 3), so its step definitions were sent back to be rewritten.
step_definitions_rejected: attempt 1..4: The reply must be JSON with 1 to 5 files ...
stuck: The step definitions failed their checks 4 times; the last failure was the reply being rejected.
```

So at attempt 3 the new rung sends the step definitions back, where the old tests expect it to go on to the split. The fake model then hands the rewrite the replies the old fixture had scripted for the split, the worker and the question. Those are not step files, so the rewrite is rejected 4 times and the job is stuck.

## Mechanism (shared by #1-#4)

`server/src/jobs/jobs.ts:2005` (`climbLadder`): at `n === 3` it calls `sameLockedScenario(prior, result, task.scenarios)` (`jobs.ts:256-260`). That returns the scenario whenever the fresh retry and the latest earlier attempt that reached a check both have `check === "scenarios"` and share a failed scenario name (`failedScenarioNames`, `jobs.ts:266`). With `sendBacksUsed(job) < MAX_MISLABEL_SEND_BACKS` (0 < 2), `sendBackLockedChecks` runs (`jobs.ts:2007-2009`), and this happens before the split block at `jobs.ts:2011`.

Each old fixture's task fails attempts 1, 2 and 3 at the scenario check on the same approved scenario, "Shout at Ann". That meets the agreed condition exactly.

Agreed text (`.harness/requirements.md` FR67, amended 2026-10-23):
> "when a task's FR71 fresh retry fails at the task's scenario check on an approved scenario, and the latest earlier attempt on this task that reached any check also failed at the scenario check on that same scenario, the step definitions are sent back (FR71's new rung, before the split)."
> "It does not fire when the failing check is a lint, typecheck or unit-test failure, or when the two attempts compared fail on different scenarios."

FR71: "when the fresh retry failed at the scenario check on an approved scenario and the latest earlier attempt that reached any check failed the scenario check on the same scenario ... send the checks back (FR67 ...); ask the planner to split the task smaller (once)".

AC77: "the job sends its step definitions back before any split ... and not when that retry failed a typecheck".

So the code is doing what the agreed text says. The old fixtures were written before this rung existed, and they assume the old order (split comes straight after the fresh retry).

## Per failure

### 1. m51-live-jobs.test.ts "answers every task question with the spec's choice, not just the first" (line 255)
- First bad commit: dee35a4 (parent 14fd434 passes).
- Mechanism: task 1's attempts 1-3 are `finish, finish` against the unwritten code, so all three fail the scenario check on "Shout at Ann" (the tight server has `taskTurnCap: 2`). The rung fires at attempt 3 (probe: "attempts 2 and 3"). The rewrite uses up the scripted `"{}"` replies, then fails 4 times and the job is stuck. Result: `final_state` is "stuck", not "ready_for_sign_off". Task 2's fixture (`brk, finish` x3) would hit the same rung for the same reason.
- Classification: **OLD_TEST_CONFLICTS_WITH_AGREED_RULE** (FR67/FR71/AC77 quoted above).
- Smallest test edit (same approach as the M45 ladder edit in dee35a4): make attempt 2 of each task fail the typecheck. The rung does not fire when the earlier attempt failed a different check. Add `const typeErr = JSON.stringify({ action: "edit", path: "src/greet.ts", content: "export function greet(name: string): string {\n  const n: number = name;\n  return `${n}`;\n}\n" });`. Then change task 1's 3rd reply from `finish` to `typeErr`, and task 2's 3rd reply from `brk` to `typeErr`. Attempt 3 resets to the last commit, so the rest of the script is unchanged.

### 2. m51-live-jobs.test.ts "a job waiting for a task question with no scripted answer is a driver failure at once ..." (line 273)
- First bad commit: dee35a4 (parent passes).
- Mechanism: two causes, both from the same rung.
  - (a) In the full file, test 1 gets stuck early and leaves 14 scripted replies unused in the shared `replies` queue (it is not cleared before this test). Job a-no-choice then takes them and gets stuck at "The model gave no usable questions in 3 attempts", so `error` is null.
  - (b) Run alone (`-t "creates the project from the kit|no scripted answer"`, in a scratch worktree at 05a1b47), it still fails. Its own fixture (`plan, finish x6`) gets three scenario-check failures on "Shout at Ann", the rung fires ("attempts 2 and 3"), the rewrite is rejected 4 times, and the job ends stuck with no task question. So `error` is null, not "driver failure".
- Classification: **OLD_TEST_CONFLICTS_WITH_AGREED_RULE** (same quotes). Cause (a) is a knock-on from #1 and goes away when #1 is fixed.
- Smallest test edit: in `replies.push(questions, shout, steps, plan, finish, finish, finish, ...)`, change the 3rd worker reply (attempt 2's first turn) from `finish` to `typeErr`.

### 3. jobsModelReplies.test.ts M51g-AC1 "split and task_question calls also record their replies" (line 203)
- First bad commit: dee35a4 (parent passes).
- Mechanism: with `taskTurnCap: 1`, the replies are `finish, finish, finish`. All three fail the scenario check on "Shout at Ann", the rung fires (probe: "attempts 2 and 3"), the `split`/`finish`/`question` replies are fed to the rewrite, the job is stuck, and `waiting_for` is null.
- Classification: **OLD_TEST_CONFLICTS_WITH_AGREED_RULE** (same quotes).
- Smallest test edit: this is the same edit already made to jobsLadder.test.ts's M45 test in dee35a4. This file's fake only accepts string or object replies, so it needs two small changes:
  - Let a scripted reply also be a function: `type Scripted = string | (() => string) | {...}`, and in the fake, `const shifted = replies.shift() ?? "{}"; const next = typeof shifted === "function" ? shifted() : shifted;`.
  - Make attempt 2's reply a function that writes a type error into the job's worktree (`join(base, "wt-ladder", <only dir>, "src/greet.ts")`) and then returns `finish`, exactly like `typeErrorThenFinish` in jobsLadder.test.ts.

### 4. jobsThinkingOff.test.ts FR81 "M51r-AC1, M51r-AC2: every job request carries think:false, and attempt 3 starts clean and fresh" (line 139)
- First bad commit: dee35a4 (parent passes).
- Mechanism: attempts 1-3 (`edit MARK-ONE, finish, finish` / `read, edit MARK-TWO, finish` / `read, finish, finish`) each fail the scenario check on "Shout at Ann". The rung fires at attempt 3 (probe), the split/question replies go to the rewrite, the job is stuck, and `waiting_for` is null.
- Classification: **OLD_TEST_CONFLICTS_WITH_AGREED_RULE** (same quotes; the fresh-retry typecheck exclusion is "It does not fire when the failing check is a lint, typecheck ...").
- Smallest test edit: make attempt 3 (the fresh retry) fail the typecheck rather than attempt 2. Attempt 2 cannot be changed, because line 164 asserts that attempt 3's prompt says "scenarios check failed", which is attempt 2's failure. Replace attempt 3's second turn `finish` with a worker edit to src/greet.ts that has a type error (`const n: number = name;`), so the line becomes `read, <typeErrEdit>, finish, // attempt 3`. The worker request count (12) and the w[6]/w[7] assertions are unchanged, because both requests come before that edit.

### 5. jobsRedGatePython.test.ts M51c-AC1 (line 360)
- First bad commit: 05a1b47 (the server code at its parent 29d3077 is the same as 90aeeb2, where this test passes).
- Mechanism: 05a1b47 changed `PYTHON_EXAMPLE` (`server/src/jobs/stepDefinitions.ts:459`). It now reads `name = context.name` outside the try, calls `farewell(name)`, and the comment says "# only the new code's error is kept for the Then step". The test's `FAREWELL_STEPS` (jobsRedGatePython.test.ts:122-140) is a word-for-word copy of the old example, so `expect(first).toContain(FAREWELL_STEPS)` fails. **Confirmed**: this is the Python twin of the TypeScript constant the owner already allowed to be updated in jobsRedGate.test.ts (29d3077 / 05a1b47).
- Classification: **OLD_TEST_CONFLICTS_WITH_AGREED_RULE**.
  - FR67: "keep only an error raised by the code under test, not one raised by the step file itself, for the `Then` to assert on", and "have each `When` read only what its own scenario's steps set".
  - AC78: "neither example keeps an error raised by the step file itself (such as a missing `context` attribute) as a result for the `Then`".
  - The old example read `context.name` inside the try, so a missing attribute was caught and kept for the Then. The new example is what AC78 requires.
- Smallest test edit: update `FAREWELL_STEPS` to the new example. Add the line `    name = context.name  # read what this scenario's own Given steps set, outside the try`, change `farewell(context.name)` to `farewell(name)`, and change the except comment to `# only the new code's error is kept for the Then step`. The same constant is also the scripted reply in the "attempt 1: passed" test at line 325, and that test still passes with the new text.

## Check that the proposed edits work (scratch worktree at 05a1b47 only, now removed)
I applied all five edits above in a scratch worktree and ran the 4 files: **47 pass / 0 fail, exit 0**. The diff is in the worker log ("candidate test edits"). Nothing was changed in the main tree.

## Owner OK
All five are edits to tests that existed before this batch. Under the project's rule (as with the M45 ladder test and the TypeScript FAREWELL_STEPS), each one needs the owner's OK before it is made. No code change is suggested.
