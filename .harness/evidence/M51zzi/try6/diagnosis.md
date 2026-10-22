# M51zzi try 6: diagnosis of job 06-py-greet-default (stuck at scenario proposal), read only

Task M51zzi-T24. Read only: no server API call, no restart, no job action, no code, requirement or test edit, no test run.

Short paths: `R6` = `.harness/evidence/M51zzi/try6/records/06-py-greet-default.json` (job 6a1d3acb-d178-4106-a752-185ad9674d9b),
`call N` = `R6.model_calls[N]` (0-based), `S` = `server/src/jobs/scenarios.ts`, `J` = `server/src/jobs/jobs.ts`,
`REQ` = `.harness/requirements.md`. Event times are 2026-10-22 Z. Repo HEAD at diagnosis: ed7a80a. Server code for try 6: f0429b4
(unchanged since try 5; `git log -1 -- server/src/jobs/scenarios.ts` = ea6a384, M51zzb, so the proposal check is the same code
for every M51zzi try).

## 1. Timeline (R6)

| # | time (Z) | event kind / call | what happened |
|---|---|---|---|
| 1 | 20:09:54.252 | `created` | job created; request: `Let greet be called with no name: greet() returns "Hello, friend!". greet("Ken") must keep returning "Hello, Ken!". ...` (`R6.request`) |
| 2 | 20:09:58.724 | `questions_asked` (call 0) | 1 question; scripted answer option 1, `answered` 20:10:00.269 |
| 3 | 20:10:06.487 | call 1 (proposal, invalid) | **Asked:** system prompt (J:2966-2972) incl. "The proposal MUST include at least one new step (new_step) that checks the behaviour the job asks for", example `farewell returns "Goodbye, Ken!"` (S:283), plain-words rule, LIBRARY_WHEN_IGNORES_DETAIL (S:297); user message lists library phrases `the name "{name}"`, `I greet them`, `the greeting is "{expected}"` (J:2959). **Proposed:** scenario `new` = Given LIB `the name "{name}"` [""], When LIB `I greet them`, Then **new_step** `the greeting is "Hello, friend!"`; scenario `keeps_working` = LIB Given ["Ken"], LIB When, Then **new_step** `the greeting is "Hello, Ken!"` |
| 4 | 20:10:06.487 | `proposal_rejected` attempt 1 | Shown to call 2 (call 2 request, last user message): `Scenario "new": the new step "the greeting is "Hello, friend!"" matches the library step "the greeting is "{expected}"". A step marked new must be worded as your own new step, not a library step: either use the library step as {"phrase": "the greeting is "{expected}"", "args": [...]}, or word your new step differently so no library step matches it.` This is the EITHER branch (S:365-367): the scenario's When is a library step, so **no reword example** was shown. Only the first bad step was named; the identical fault in `keeps_working` (`the greeting is "Hello, Ken!"`) was not (S:357-368 returns on the first match) |
| 5 | 20:10:12.202 | call 2 (proposal, invalid) | Same scenarios; Thens reworded to `greet() returns "Hello, friend!"` and `greet("Ken") returns "Hello, Ken!"` (the owner's request wording, `R6.request`) |
| 6 | 20:10:12.202 | `proposal_rejected` attempt 2 | Shown to call 3: `Scenario "new", Then step "greet() returns "Hello, friend!"": this new step contains the character "(". A new step must be plain words ... for example write I say farewell to "Ken", not I call farewell("Ken").` (S:276-280). Call 3's request carries only call 2's reply and this reason (J:2976-2981; `rejectedAttempt` overwritten at J:2578): rejection 1 is no longer in the context |
| 7 | 20:10:17.844 | call 3 (proposal, invalid) | Byte-for-byte the call-1 proposal again (Thens back to `the greeting is "..."` as new). AC57(c)'s repeat note compares only with the just-rejected reply (J:2571-2572), so it did not fire |
| 8 | 20:10:17.844 | `proposal_rejected` attempt 3 | same text as #4 (EITHER branch) |
| 9 | 20:10:17.844 | `stuck` | "The model gave no usable scenario proposal in 3 attempts." (J:2653-2659; cap `MAX_PROPOSAL_ATTEMPTS = 3`, J:43). 4 model calls, 24.1 s (watch.log line 218). No review call happened: review only follows a passing check |

The system prompt is identical in calls 1-3 (same md5 of `messages[0].content`).

## 2. Feedback source (file:line)

- Library-match reason: S:357-368. Branch at S:365: if the scenario has a new `When`, the reason is reword-only with the fixed example
  `greet returns "Hello, friend!"` (S:305, S:366); otherwise the EITHER text "either use the library step ... or word your new step
  differently" (S:367), with **no example**. Returns at the first match only (S:368).
- No-new-step rule: S:316 (`NO_NEW_STEP_REASON`) enforced at S:377, switched on by J:2552 (`checkProposal(..., true)`).
- Plain-words reason: S:276-280.
- Retry request: J:2976-2981 carries the last rejected reply + reason only; reason built at J:2563-2578 (repeat note only vs. the
  just-rejected reply, J:2571-2575).
- **The EITHER branch is a dead end for this job.** In call 1 the Then was the proposal's only new step. Following option 1 ("use the
  library step") gives a proposal with no new step at all, which S:377 refuses with NO_NEW_STEP_REASON. That exact rule ended M51 run 6's
  job 06 stuck at proposal 3/3 (`.harness/evidence/M51/run6/records/06-py-greet-default.json`, `proposal_rejected` 10:00:04/10:00:11/10:00:19
  "The plan adds no new step to check", `stuck` 10:00:19). So the one concrete fix the server spelled out could not pass, and the
  workable fix (reword) came without the example.
- T12 follow-up (a) (reword example shown when the matched step is a Given) is **not** the cause here: the example was not shown at all
  in try 6. Rejection 2's `greet() returns` copies the owner's request text, not the server example.

## 3. Comparison with passing runs

What feedback each run's library-match rejections took (S:365 branch) and what its accepted proposal's new Then was
(`proposal_rejected` events; first `ok` proposal call in each record):

| run | rejections (time Z, branch / kind) | outcome | accepted `new` scenario When / Then |
|---|---|---|---|
| M51zr/try1 | 11:47:57.752 REWORD-ONLY | ready | When new `I call greet with no arguments`, Then new `greet returns "Hello, friend!"` |
| M51zr/try2 | 14:09:02.020, 14:10:37.599 REWORD-ONLY | ready | When new `greet returns "Hello, friend!"` |
| M51zs | 15:08:19.463, 15:08:24.579, 15:09:28.658 REWORD-ONLY | ready | Then new `greet() returns ...` (pre-plain-words rule) |
| M51zy | 13:16:35.691, 13:16:40.846 REWORD-ONLY (keeps_working steps, one per attempt) | ready | Then new `greet returns "Hello, friend!"` |
| M51zzc | none | ready | Then new `greet returns "Hello, friend!"` |
| M51zzf | 11:52:13.069 REWORD-ONLY, 11:52:19.438 PLAINWORDS, 11:52:25.850 REWORD-ONLY (revert) | **stuck** | - |
| M51zzh/try1 | 12:33:45.454 REWORD-ONLY | ready | When new `greet returns "Hello, friend!"` |
| M51zzi/try2 | 07:41:10.779, 07:41:15.851 REWORD-ONLY (keeps_working, one per attempt) | ready | Then new `greet returns "Hello, friend!"` |
| M51zzi/try3 | 15:43:06.024, 15:43:11.710, 15:44:16.329, 15:44:23.178, 15:44:29.625 REWORD-ONLY (one step named per attempt) | **stuck** | - |
| M51zzi/try4 | 16:38:18.318 REWORD-ONLY | ready | Then new `greet returns "Hello, friend!"` |
| M51zzi/try5 | 19:14:43.696, 19:14:49.146, 19:16:07.213 REWORD-ONLY | ready | Then new `greet returns "Hello, friend!"` |
| **M51zzi/try6** | 20:10:06.487 **EITHER**, 20:10:12.202 PLAINWORDS, 20:10:17.844 **EITHER** (revert) | **stuck** | - |

Findings:
- On attempt 1 the model marks the library Then `the greeting is "..."` as new in nearly every run (12 of 13 runs since run 9 had a
  first-attempt rejection, all 12 library matches: 10 on the `new` scenario's Then, 2 on keeps_working steps (M51zy, M51zzi try 2)). The prompt's "MUST include at least one
  new step ... that checks the behaviour" (J:2968) plus a Then-shaped example (S:283) pushes the check step to be new, and in this job the
  library already has that check.
- Every passing run that was rejected recovered after REWORD-ONLY feedback (8 runs), and 7 of those 8 accepted a step worded exactly
  as the server's example `greet returns "Hello, friend!"` (S:305; M51zs used `greet() returns`). The example is what rescues job 06.
- Try 6 is the **only** run since AC57's fix (M51zq) where the `new` scenario kept the library When `I greet them`, so it is the only one
  that got the EITHER text, without the example and with a dead-end first option. (Reusing `I greet them` with `the name ""` also breaks the
  prompt's LIBRARY_WHEN_IGNORES_DETAIL rule, S:297 - that part is the model's choice.)
- The two other post-AC57 stuck runs failed on the other two feedback weaknesses: try 3 on one-step-per-rejection naming (S:368; 5
  rejections each naming one step), M51zzf on single-turn memory (rejection 3 at 11:52:25.850 repeats rejection 1 after a plain-words
  rejection, same shape as try 6, J:2578/J:2976-2981).

## 4. Pass history (job 06 scenario proposal, all saved records)

Records with a 06 file: M51 (initial, rerun, run3-run7, run9), M51i/run, M51zr/try1-2, M51zs, M51zy, M51zzc, M51zzf, M51zzh/try1,
M51zzi/try2-6 (M51zzi/try1 has no 06 record).

- Since the library-match check (run 9 on, 13 runs): proposal check passed on the first attempt 1/13 (M51zzc); stuck at proposal 4/13
  (run 9, M51zzf, M51zzi try 3, M51zzi try 6).
- Since AC57's fix (M51zr/try1 on, 12 runs): first-attempt pass 1/12; stuck at proposal **3/12 (25%)**; the other 9 reached ready for
  sign-off.
- Since try 3 (tries 3-6): stuck at proposal **2/4**.
- Before the library-match check, M51 run 6 stuck at proposal 3/3 on the no-new-step rule (S:316/S:377), see section 2.

## 5. Gap check against the agreed requirements

- FR66 (REQ:593-605): proposals schema-checked, library phrases offered, refused proposals proposed again. Nothing in FR66 prescribes the
  wording of a rejection.
- AC55 (REQ:1147-1151): "a proposal step marked new whose words match an existing library step is sent back with the reason". Met.
- AC57 (REQ:1167-1179): (b) when the scenario's When is new, offer only rewording with a worked example. The server does this (S:365-366).
  AC57 does **not** require the "either use the library step" option in any other case; the run-9 decision (REQ:2084-2103) names "use the
  library step" as a dead end and AC57 fixed only the new-When case. (c) repeat note vs the just-rejected reply: met literally (J:2571-2575);
  attempt 3 repeated attempt 1, which (c) does not cover. "FR66's 3 proposal attempts are unchanged" - the fix does not need to touch it.
- FR78(A): not reached (no review call in R6).
- So the server behaved as agreed, but its feedback is defective in a way the requirements leave room to fix: it offers as the first
  remedy a change that another agreed rule (the no-new-step rule, S:377) refuses, it withholds the worked example that every passing run
  used, and it names one bad step per attempt. None of these is mandated by a requirement; the fixed example is a server choice (S:305).

## 6. Class

CLASS-06: GAP_WITHIN_REQUIREMENTS - the library-match rejection (S:365-368) offered "use the library step" when that step was the proposal's only new step (a certain no-new-step refusal, S:377) and withheld the reword example that 7 of the 8 recovering runs used word for word; fixable without a requirement change.

Evidence for: section 2 (dead-end option, no example; same mechanism as the run-6 stuck), section 3 (try 6 is the only post-AC57 run on the
EITHER branch and the only one stuck that way; 7 of the 8 recovering runs used the example's exact words), section 4 (25% stuck-at-proposal since AC57,
2/4 since try 3 - a recurring failure the server's own feedback makes likely). Recurrence is honest: the other two post-AC57 stuck runs
(try 3, M51zzf) also failed on server feedback shape (one step named per attempt; only the last rejection carried), not on model output the
feedback warned against.

Against MODEL_VARIANCE: the model did follow the server's only spelled-out alternative by rewording on attempt 2; its first attempt matched
what 12/13 runs do; and the feedback it then got had no viable named path. A failure the feedback makes likely is not variance.
Against NEEDS_REQUIREMENT_CHANGE: no requirement mandates the EITHER text, first-match-only naming, or last-rejection-only context; AC57
already establishes reword-only-with-example as agreed behaviour, and FR66's 3 attempts can stay.

Smallest fix (named, not made): in `checkProposal` (S:365) also take the reword-only branch, with the worked example, when the matched new
step is the proposal's only new step (i.e. when using the library step would leave no new step and trip S:377). Same milestone, next
smallest and the cause of try 3: report every library-matched new step in one reason instead of returning on the first (S:357-368).
Optional, the cause of M51zzf and try 6's revert: carry earlier rejection reasons of this proposal round into the retry request
(J:2578, J:2976-2981). Each needs a planned, checked and reviewed milestone under M51zzi-AC3, with offline replays of R6 and the try-3 record.

In plain words: with no change, job 06 gets stuck at this step about 1 time in 4 (3 of 12 runs since the last fix, 2 of the last 4), so a
6/6 run with no change fails here roughly a quarter of the time on this job alone.
