# M51zzi try 5: diagnosis of job 02-ts-greet-title (read only)

Task M51zzi-T20. Read only: no server API call, no restart, no job action, no code, requirement or test edit, no test suite run, no commit.
The one tool run was the job worktree's own Biome binary (`node_modules/@biomejs/cli-darwin-arm64/biome`, 2.5.15) on scratch copies of
the attempt-1, -2 and -4 step files in the scratchpad (not in the worktree). The point was to see what FR79's safe fixes did to each file.

Short paths: `R5` = `records/02-ts-greet-title.json` (job 16f731aa-2d42-48a9-8828-f2fce50f7e7d), `call N` = `R5.model_calls[N]` (0-based).
`J` = `server/src/jobs/jobs.ts`, `SD` = `server/src/jobs/stepDefinitions.ts`, `SFC` = `server/src/jobs/stepFileChecks.ts`,
`TO` = `server/src/jobs/trimOutput.ts`, `REQ` = `.harness/requirements.md`, `MS` = `.harness/milestones.md`,
`WT` = `/Users/ryankenny/.phone-models/worktrees/16f731aa-2d42-48a9-8828-f2fce50f7e7d` (project m51-ts, base 41adcdb).
All times are 2026-10-22 Z. Repo HEAD at diagnosis time: 5b1c784. Server code run: f0429b4. `git log f0429b4..HEAD -- server/src server/scripts` is empty.

---

## 1. Timeline

| # | time (Z) | event kind / call | what happened |
|---|---|---|---|
| 1 | 18:46:22.577 / 18:46:24.213 | `questions_asked` / `answered` (call 0) | 1 question. Scripted answer: "The title should be prepended to the name with a space in between, only if provided" (call 2 user message) |
| 2 | 18:46:30.785 | `proposed` (call 1) | proposal 1. Scenario "new": Given the name "Ada" (library); **When I greet them with title Dr (new, `Dr` not quoted)**; Then the greeting is "Hello, Dr Ada!" (library). Scenario "greet without title keeps working": all library steps (`R5.approved_scenarios.plain_text.steps`) |
| 3 | 18:46:50.653 / 18:46:52.663 | `scenario_review` (call 2, qwen3.8:27b, temperature 0, seed 78) / `approved` | "review 1: passed". The driver approved |
| 4 | 18:46:53.545 / 18:46:53.551 | `worktree_created` / `feature_written` | feature `features/job-16f731aa-....feature` |
| 5 | call 3 (18:48:04.653) | step_definitions attempt 1 | Prompt: the SD system text (SD:549 onward) plus `notWrittenYet` (SD:499-530). That text shows the dynamic import pattern (`const mod = await import(modulePath)`, SD:487) and **says nothing about `@ts-expect-error` or `@ts-ignore`**. Reply: one When, **`When("I greet them with title {string}", async (title: string) => ...)`**. Line 10 is `// @ts-expect-error - greet function may not yet accept title parameter` and line 11 is `greeting = greet(name, title);`. That calls a bare `greet`, which is never imported, so the directive hides TS2304. `mod` is unused |
| 6 | 18:48:07.966 | `step_file_checks` attempt 1: passed; safe fixes changed the file | Biome format re-indented with tabs (scratch run). The directive was **used** (it hid the undefined `greet`), so tsc passed |
| 7 | 18:48:07.966 | `step_match_check` attempt 1: failed | Shown to the model in full (call 4, last user message): "Unmatched feature steps: - When I greet them with title Dr / Step expressions they were compared against: - When: I greet them with title {string} / Write an expression that matches each unmatched feature line exactly." The message is clear and names both sides. `{string}` needs a quoted value, and `Dr` is not quoted |
| 8 | call 4 (18:48:13.735) | step_definitions attempt 2 | The retry is 4 messages: system, first user, the earlier reply, then the rejection (SD:549-551). **The model kept `{string}`**, so the step-match error was not fixed. It changed `greet(...)` to `mod.greet(name, title)` and added `let name = ""`. `mod` is `any` (dynamic import of a string path), so line 11 no longer has a type error and the **directive is now unused** |
| 9 | 18:48:14.911 | `step_file_checks` attempt 2: failed (typecheck) | Shown to the model (call 5 last user message): "The step definitions failed the project's typecheck after the automatic fixes. / The typecheck check failed (bun run typecheck, exit 2). / features/steps/job-16f731aa-....steps.ts(11,3): error TS2578: Unused '@ts-expect-error' directive." The TS2578 code, its message and file(line,col) were all visible |
| 10 | call 5 (18:48:22.084) | step_definitions attempt 3 | **The reply is byte-identical to attempt 2** (`call 4.reply == call 5.reply`: True). The model changed nothing |
| 11 | 18:48:22.746 | `step_file_checks` attempt 3: failed (typecheck) | Same TS2578 at (11,3). Shown in full in the call 6 prompt |
| 12 | call 6 (18:48:28.332) | step_definitions attempt 4 | It added a comment line and changed the directive to **`// @ts-ignore`** (now line 12). It still kept `{string}` |
| 13 | 18:48:28.921 | `step_file_checks` attempt 4: failed (typecheck) | TS2578 at **(12,3)**. A `@ts-ignore` cannot raise TS2578. Biome's safe fix (`bunx biome lint --write`, SFC:38, run at SFC:108; Biome rule `noTsIgnore`) rewrote `@ts-ignore` into `@ts-expect-error`. This was confirmed on a scratch copy: the diff after `lint --write` shows line 12 `// @ts-ignore` → `// @ts-expect-error`, and also `let name` → `const name` |
| 14 | 18:48:28.921 | `stuck` | "The step definitions failed their checks 4 times; the last failure was the typecheck." (J:1606-1610). `R5.stuck.steps_tried` = attempt 1 step match, attempts 2-4 typecheck. The live-run log line 27 has 18:48:29.283 "ended stuck in 131.1s, 7 model calls" |

Totals: 7 model calls (questions, proposal, scenario review, 4 step definitions). `setup_ms` 126 977. No plan, no send-back, no task.

**Counterfactual (decisive).** Every step-definition reply (calls 3-6) kept the expression `I greet them with title {string}`, and the feature line is `When I greet them with title Dr`. Suppose attempt 4's typecheck had passed, either because the safe fix had not converted `@ts-ignore` or because the model had dropped the directive. The step match check at J:1488-1506 would then have failed attempt 4 exactly as it failed attempt 1, and the job would still have ended stuck at the cap of 4. So the TS2578 loop was not the only cause of the stuck job. The root cause is that the model never fixed its step expression after an explicit message that named the mismatch.

## 2. Source of the `@ts-expect-error` directive

- **The server's prompt does not mention it.** A grep for `ts-expect-error|ts-ignore|noTsIgnore` over `server/src` and `server/scripts` (tests excluded) finds no hit in any prompt or template. The only hits are review-bench fixture text (`server/scripts/fixtures/review-bench/labels-tuning.json:24-25`), which describes a *bad* `@ts-ignore` case and is never sent to the job model. The TypeScript guidance in SD:499-530 (example at SD:487-490, wording at SD:514) recommends a dynamic `import()` of a string variable. That pattern makes `mod` `any`, and an `any` value never needs a suppression directive.
- **The fixture project does not show it.** The pattern file `WT/features/steps/greet.steps.ts` (quoted in full in the call 3 prompt) has no directive. `WT/tsconfig.json` is `strict` with no `noUnusedLocals`. `WT/biome.json` is `recommended: true`, which turns on Biome's `noTsIgnore` (safe fix → `@ts-expect-error`).
- **The model chose it.** qwen3-coder-next added the directive itself on attempt 1 (call 3) to hide its call to an undefined `greet`. When attempt 2 switched to `mod.greet`, the directive became unused. The model then kept it (attempt 3, identical reply) and finally swapped it for `@ts-ignore` (attempt 4). The server's safe fix turned that back into `@ts-expect-error` (row 13).
- **Earlier job 02 runs show the same model habit.** M51 run 9 (call 5 reply line 10) and M51zzi try 3 (call 11 reply line 20) both wrote `// @ts-expect-error` and both got TS2578. Run 9 also hit the `@ts-ignore` → `@ts-expect-error` safe-fix conversion: its call 6 reply used `@ts-ignore` at line 11, and the call 7 prompt reports TS2578 at (13,4). Both runs recovered within the cap by deleting the directive (run 9 call 7, try 3 call 12). See section 4.

## 3. Are M51zzn / M51zzo implicated? No.

- `git diff --stat c549f06..f0429b4 -- server/src server/scripts` touches only `jobs.ts` (13 lines), `taskPlan.ts`, `trimOutput.ts` (8 lines) and tests.
  - The jobs.ts hunks are at J:1946-1991 (M51zzn): the planner's split check reads the tracked files and adds `NEW_TEST_SAME_TASK_RULE` to the split prompt. That is the planning stage. Job 02 never reached planning (no `plan_*` event in R5).
  - The TO change (M51zzo) only *adds* kept lines (`RUFF_RULE`, `RUFF_LOCATION`, TO:30-31, TO:87). The TypeScript diagnostic line was already kept by `FAILURE`'s `^\S+\(\d+,\d+\):` alternative (TO:27-28), which is unchanged. On top of that, SFC:48-51 falls back to raw output if the trim loses the file. The record confirms the model saw the full TS2578 line (calls 5 and 6 prompts).
  - `stepFileChecks.ts` and `stepDefinitions.ts` were not changed by either milestone. Their last commits are 84cfa7b / 34e9408 / 0e07e08 (M51zl/M51zk/M51zj). `MAX_STEP_DEFINITION_ATTEMPTS = 4` (J:112) is unchanged.
- Neither change touches the safe-fix commands (SFC:34-40), the step-match check (J:1488-1506), the retry message (SD:549-551) or the cap (J:1323, J:1606).

## 4. Pass history

### 4a. Job 02 at the step-definition stage (records under `.harness/evidence/M51*/…/records/02-ts-greet-title.json`)

| run | result | new step(s) as proposed (quoted?) | step-def attempts | TS directive in a reply | how the step-def stage ended |
|---|---|---|---|---|---|
| M51 run 9 | ready | `I call greet with "Ada" and "Dr"` … (quoted) | 4 | yes (`@ts-expect-error`, then `@ts-ignore` → converted by safe fix) | TS2578 at 10:06:15.509 and 10:06:22.750, directive dropped, passed 10:06:30.372, red gate passed at attempt 4 (10:09:39.984) |
| M51zn try 1 | ready | quoted | 3 | no | typecheck failed twice (other errors), passed attempt 3 |
| M51zs | ready | quoted | 1 | no | passed attempt 1 |
| M51zy | stuck | quoted | 4 | no | red-gate mislabel x4 (old, before M51zza) |
| M51zzc | ready | quoted | 1 | no | passed attempt 1 |
| M51zzf | ready | quoted | 1 | no | passed attempt 1 |
| M51zzi try 1 | ready | quoted | 1 | no | passed attempt 1 |
| M51zzi try 2 | stuck | quoted | many | no | label contradiction (fixed by M51zzm / AC76) |
| M51zzi try 3 | ready | **unquoted** (`the name is Ada`, `I call greet with name Ada and title Dr`) | 4 | yes (`@ts-expect-error`) | TS2578 15:14:13.840 → directive dropped; **step_match_check failed 15:14:26.440 and 15:14:41.191 (`{string}` vs unquoted), model switched to literal expressions** (call 13) and fixed the quotes (call 14); red gate passed attempt 4 (15:16:09.988) |
| M51zzi try 4 | ready | unquoted-free new steps | 1 | no | passed attempt 1 |
| **M51zzi try 5** | **stuck** | **unquoted** (`I greet them with title Dr`) | 4 | yes, all 4 | step match failed attempt 1, then TS2578 x3, `{string}` never fixed |

On the code since M51zzc, job 02's step-definition stage passed in 6 of 7 runs (M51zzc, M51zzf, tries 1, 3, 4, plus try 2 got through it; try 2 failed later, at the red gate, for a reason since fixed). Try 5 is the first time it was stuck *at the step definitions*. Job 02's overall result in M51zzi: try 1 ready, try 2 stuck (fixed), try 3 ready, try 4 ready, try 5 stuck.

### 4b. TS2578 / directives in any job record

`grep -rl TS2578` over `.harness/evidence/` finds it in the job records of only three runs, all job 02: M51 run 9, M51zzi try 3 and M51zzi try 5. The other hits are `jobs-before.json` / `server-jobs-at-close.json` snapshots of those same jobs, plus watch logs. `ts-expect-error` appears in records only for those three runs. `ts-ignore` also appears in M51 run 4 (job 02) and M51 run 5 (job 01), which were old code and did not end on TS2578. **In both earlier TS2578 cases the model removed the directive on its next attempt and the job went on to pass.** Try 5 is the only case where the model kept the directive across three rejections. One of those three was a byte-identical resend (row 10).

## 5. Gap check (agreed requirements vs what the server did)

| requirement | what it says | what happened | conforms? |
|---|---|---|---|
| REQ:606-615 FR67 | step definitions pass, in order and stopping at the first failure: FR79, FR78(B) review, red gate; "Any failure in this chain goes back to the model with its reason and uses one attempt; after 4 attempts in total the job is *stuck*" | 4 attempts (J:1323), each failure's reason sent back (SD:549-551; calls 4-6 last user messages). Stuck after attempt 4 (J:1606-1610, `stuck` 18:48:28.921) | yes |
| FR67 dry run / step matching (M51za, J:1488-1506) | strict dry run: zero undefined steps. The match check is feedback before the review and red gate | failed attempt 1 with a full, explicit message naming the unmatched line and the compared expression (`step_match_check` 18:48:07.966) | yes |
| REQ:763-768 FR79 | "runs the project's safe automatic fixes on just those files (the formatter, and the linter's fix mode …), then the project's lint and typecheck; errors in the new step-definition files go back to the model with the trimmed output and use one of FR67's attempts" | `biome format --write` + `biome lint --write` on the one step file (SFC:34-40, SFC:108). Typecheck output kept the TS2578 line with file(line,col) (TO:27-28; calls 5, 6 prompts). Each failure used one attempt (`step_file_checks` 18:48:14.911, 18:48:22.746, 18:48:28.921) | yes |
| FR79 safe fix changing `@ts-ignore` → `@ts-expect-error` | FR79 asks for "the linter's fix mode" and does not limit which safe fixes run. It also does not require telling the model what a safe fix changed | Biome's `noTsIgnore` safe fix did this on attempt 4. Since attempt 4 was the last attempt, no later prompt could have explained it | conforms. A possible usability gap (see section 6) |
| FR78(B) step-definition review | runs after FR79, before the red gate | never reached (FR79 or step match failed every attempt) | yes |
| MS:1871 M51zzi-AC3 | no-change re-run only on a model-variance diagnosis | this file | n/a |

I found no requirement that the server failed to meet and no code path that behaved against the agreed text.

## 6. Class and evidence

CLASS-02: MODEL_VARIANCE - the server and driver behaved as FR67/FR79 require (4 attempts, every failing check's reason and TS2578 line shown, stuck at the cap); job 02 got stuck because qwen3-coder-next never changed its `{string}` step expression to match the unquoted feature line `When I greet them with title Dr`, despite an explicit step-match message, and kept an unneeded `@ts-expect-error` (one byte-identical resend), choices that passing runs (try 3 with the same unquoted pattern, run 9 with the same TS2578 and the same safe-fix conversion) did not make.

**For MODEL_VARIANCE.**
- The step-definition calls carry no seed or temperature (`call 3-6 .request.options` = `{num_ctx: 32768}` only), so replies are sampled and vary from run to run. The same model on the same job got past both obstacles in earlier runs. In M51zzi try 3 it fixed `{string}` against unquoted values after the same step-match message (call 13 → call 14) and dropped a TS2578 directive (call 12). In run 9 it got past TS2578 even after the same `@ts-ignore` conversion (call 7).
- Attempt 3 is a byte-identical resend of attempt 2 (row 10). That is the model failing to act on clear feedback, not the feedback missing.
- The counterfactual in section 1: even with no TS2578, the unfixed expression would have failed the step match on attempt 4.

**Against GAP_WITHIN_REQUIREMENTS.** Every FR67/FR79 obligation was met (section 5 table). The TS2578 line, with code and location, reached the model (calls 5, 6). The step-match reason was complete (call 4). Neither M51zzn nor M51zzo changed this path (section 3). The safe fix converting `@ts-ignore` is FR79's agreed "linter's fix mode". No requirement asks for the fix to be reported or limited.

**Against NEEDS_REQUIREMENT_CHANGE.** No agreed rule makes this outcome likely. The rules have let job 02 through the step-definition stage in 6 of 7 recent runs. The two features that touched this job are not decisive:
- (a) Retry context: the retry carries only the latest rejection (SD:549-551). This means the step-match message was not repeated after attempt 2. But the model ignored it while it *was* the latest message (attempt 2), so repeating it would likely not have changed the result.
- (b) Biome's `@ts-ignore` → `@ts-expect-error` conversion: it hit only the final attempt, and run 9 recovered from the same thing.

Either of these could be a future hardening item, and either would need a requirement amendment. Neither one caused this failure. These are noted, not proposed:
- carry every earlier rejection reason in the step-definition retry;
- name what the safe fixes changed when a later check fails, e.g. "the safe fixes turned your `@ts-ignore` into `@ts-expect-error`";
- tell the TypeScript step writer that `mod` from a dynamic import needs no suppression directive.

**How likely a re-run hits it again, in plain words.** This exact stall has happened once in the 20 job 02 records on file, and once in the 7 runs on current-era code. Two things have to line up for it: the proposer writes the new step without quotes around "Dr", *and* the step writer then keeps the wrong pattern and a pointless type-check comment through all four tries. Unquoted values showed up in 2 of the last 5 proposals (try 3, try 5), and try 3 recovered from them. A rough guess for a re-run: job 02 gets stuck this way about 1 time in 10, and it passes about 8 or 9 times in 10, in line with its record since M51zzc.
