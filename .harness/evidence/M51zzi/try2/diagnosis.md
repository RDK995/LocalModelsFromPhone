# M51zzi try 2 — diagnosis of job 02-ts-greet-title (read only)

Task M51zzi-T8. Read-only: no server API call, no restart, no job action, no code/requirement/test edit, no test run.
Sources: the saved record only (no live snapshot needed).

Short paths: `R02` = `.harness/evidence/M51zzi/try2/records/02-ts-greet-title.json` (job e1f52f25-8734-4000-ac41-7e40c4b35fb4),
`J` = `server/src/jobs/jobs.ts`, `REQ` = `.harness/requirements.md`. `call N` = `R02.model_calls[N]` (0-based).
Repo HEAD at diagnosis time: 4a277b2d1e612a81974ebf5744d9502c43d7d668. `git log b59e1cd..HEAD -- server/src` is empty, so
the code the try-2 server ran (branch base b59e1cd) is the code cited here; `J` last changed in 7abb257 (2026-10-21 21:16).

## 1. Timeline (R02 events + model calls)

Answers were scripted: every question got its *suggested* option (R02.answers, all `option: 1`, 06:58:18.129Z). Q1 was
the model's own question "How should the title argument be handled if it's provided but is an empty string?" → "Treat
empty string as no title". That answer is what put an empty-title scenario into every proposal.

`empty` = scenario about an empty title ("greet with no title" / "greet with empty title" / "empty title treated as no title").

| # | time (Z) | event kind / call | what happened | `empty` label |
|---|---|---|---|---|
| 1 | 06:58:17.909 | `questions_asked` (call 0) | 3 questions, incl. empty-string question | - |
| 2 | 06:58:27.122 | `proposal_rejected` (call 1) | library-step wording clash ("I greet them") | keeps_working |
| 3 | 06:58:35.950 | call 2 proposal ok | | keeps_working |
| 4 | 06:59:09.452 | `scenario_review` 1 fail (call 3) | "implementation detail" in When steps | - |
| 5 | 06:59:44.351 | `proposal_rejected` (call 4) | library-step clash | keeps_working |
| 6 | 06:59:53.745 | call 5 proposal ok | | **keeps_working** |
| 7 | 07:01:02.614 | `scenario_review` 2 fail (call 6) | **"greet with empty title: The label is wrong ... new behavior added by this job ... should be labeled 'new'"** | reviewer demands new |
| 8 | 07:01:35.880 | call 7 proposal ok | proposer complies | new |
| 9 | 07:02:18.693 / 07:03:41.802 | `scenario_review` 3, 4 fail (calls 8, 11) | objections about the *no-title* scenario only | new |
| 10 | 07:03:00.020 / 07:03:43.512 | `proposed` 1 / `approved` | driver approves proposal 1 | new |
| 11 | 07:05:21.749–07:06:31.058 | `step_file_checks` 1 pass, `step_definition_review` 1 pass | | |
| 12 | 07:06:34.323 | `red_gate` attempt 1 fail | "Scenario "empty title treated as no title" passed. It must fail first." | |
| 13 | 07:08:02.775 | `red_gate` attempt 2 fail | same sign | |
| 14 | 07:08:02.779 | `checks_sent_back` (1st) | "...passed before the work although marked new, on 2 red-gate runs in a row." | |
| 15 | 07:08:13.567 | `proposal_rejected` (call 16) | library-step clash | keeps_working |
| 16 | 07:08:21.432 | call 17 proposal ok (request carries the sent-back note, call 16/17 request user msg) | proposer **corrects** the label | **keeps_working** |
| 17 | 07:09:45.045 | `scenario_review` 1 fail (call 18) | reviewer reasons at length and concludes **"the scenario 'empty title treated as no title' should be labelled 'new'"** | reviewer demands new |
| 18 | 07:10:22.081 | call 19 proposal ok | proposer flips every scenario to new | new |
| 19 | 07:10:50.545 | `scenario_review` 2 fail (call 20) | "new without title" should be keeps_working | new |
| 20 | 07:12:05.006 / 07:14:32.753 | `scenario_review` 3, 4 fail (calls 22, 25) | step wording objections; `empty` not challenged | new |
| 21 | 07:12:49.167 / 07:14:33.449 | `proposed` 2 / `approved` | driver approves proposal 2 (review cap reached, FR78 owner-sees-objection path) | new |
| 22 | 07:17:24.779 | `red_gate` attempt 1 fail | same "passed ... must fail first" | |
| 23 | 07:19:01.783 | `step_definition_review` attempt 2 fail | "with only the name" step passed `""` | (not a red-gate run) |
| 24 | 07:20:31.009 | `red_gate` attempt 3 fail | same sign → streak of 2 red-gate runs | |
| 25 | 07:20:31.009 | `checks_sent_back` (2nd) | same reason | |
| 26 | 07:20:43.153 | `proposal_rejected` (call 32) | library-step clash | keeps_working |
| 27 | 07:20:52.062 | call 33 proposal ok | proposer **corrects** the label again | **keeps_working** |
| 28 | 07:21:20.727 | `scenario_review` 1 fail (call 34) | **"empty title treated as no title: The label is wrong ... the project currently likely errors or ignores the second argument ... it should be labeled 'new'"** | reviewer demands new |
| 29 | 07:21:57.355 | call 35 proposal ok | proposer complies | new |
| 30 | 07:22:19.658 / 07:22:21.438 | `scenario_review` 2 pass (call 36), `proposed` 3, `approved` | | new |
| 31 | 07:25:13.395 | `red_gate` attempt 1 fail | same sign | |
| 32 | 07:26:56.405 | `step_definition_review` attempt 2 fail | not a red-gate run | |
| 33 | 07:28:26.968 | `red_gate` attempt 3 fail | same sign → 3rd streak | |
| 34 | 07:28:26.968 | `stuck` | "The checks were sent back 2 times for mislabelled scenarios and scenario "empty title treated as no title" still passes before the work although marked new." | |

Totals match the packet: 43 model calls, 6 `proposal_rejected`, 10 `scenario_review`, 3 `proposed`, 6 `red_gate`,
2 `checks_sent_back`, 0 plan attempts (planning is after the red gate passes).

## 2. The label question

- **Proposer's label.** The job model (`qwen3-coder-next:latest`) labelled `empty` **keeps_working** in its first valid
  proposal of every cycle (call 2 06:58:35.950Z, call 5 06:59:53.745Z, call 17 07:08:21.432Z, call 33 07:20:52.062Z). It
  only labelled it `new` after the scenario reviewer told it to (calls 7, 19, 35).
- **What the code did before the work.** At base 41adcdb (`R02.worktree.base_commit`), `src/greet.ts` is
  `export function greet(name: string): string { return \`Hello, ${name}!\`; }` (read via `git show 41adcdb:src/greet.ts`
  in the job worktree). JavaScript ignores the extra argument at run time, and the step definitions import the module
  through a `string`-typed path (call 37 reply: `const modulePath: string = "../../src/greet.ts"; ... mod.greet(nameArg,
  titleArg)`), so `tsc --noEmit` has nothing to object to. `greet("Ada", "")` therefore already returned `"Hello, Ada!"`,
  which is exactly what the scenario's Then asserts. The red gate saw this every time (`red_gate` 07:06:34.323Z,
  07:08:02.775Z, 07:17:24.779Z, 07:20:31.009Z, 07:25:13.395Z, 07:28:26.968Z; `R02.stuck.output`: "3 scenarios (2 passed,
  1 failed)", only "new with title" failed).
- **Was "new" a mislabel?** Under the system's own definition, yes: a *new* scenario "must fail before the work is done"
  (FR67 REQ:610-612; FR80 REQ:755-758; reviewer rule (6) J:2848). In meaning it is new behaviour (the job adds the
  argument), but the old code satisfies it by accident. The proposer's `keeps_working` was the label that would pass the
  red gate.
- **Reviewer vs red gate: they contradicted each other, three times out of three.** Each time the proposer offered
  `keeps_working`, the scenario reviewer (`qwen3.8:27b`) failed the proposal and demanded `new` (call 6 07:01:02.609Z, call
  18 07:09:45.023Z, call 34 07:21:20.713Z). Its reason in call 34 is a guess about code it cannot see: "the project
  currently likely errors or ignores the second argument". The red gate then proved the opposite each time.
- **Why the reviewer could not know.** The scenario-review request is built from the request, questions/answers, the
  proposal and the step library only (`scenarioReviewRequest`, J:2831-2834). It gets neither the project source nor the
  sent-back note: the note is added only to the *proposer's* request (`proposalRequest`, J:2870-2882). Call 34's request
  (user message) confirms: no "Checks sent back" section. Its review runs at temperature 0 with a fixed seed (FR78
  REQ:736-737), so near-identical inputs gave the same "make it new" verdict each cycle.

## 3. Comparison with job 02's passing runs

| run | record | Q/A that matter | approved scenarios (label) | send-backs | result |
|---|---|---|---|---|---|
| M51zzc | `.harness/evidence/M51zzc/records/02-ts-greet-title.json` | signature / Mocha / optional param; no empty-string question | "new" (new), "keeps_working" (keeps_working) | 0 | ready_for_sign_off |
| M51zzf | `.harness/evidence/M51zzf/records/02-ts-greet-title.json` | optional / Vitest / space; no empty-string question | "new" (new), "keeps_working" (keeps_working) | 0 | ready_for_sign_off |
| M51zzi try 1 | `.harness/evidence/M51zzi/try1/records/02-ts-greet-title.json` | one question (prepend title); no empty-string question | "Greeting with a title" (new), "Greeting without a title" (keeps_working) | 0 | ready_for_sign_off |
| M51zzi try 2 | R02 | **empty-string question asked, "treat as no title" chosen** | + "empty title treated as no title" (new) | 2 | stuck |

The passing runs did not *avoid* or *correctly label* the scenario: they never had it, because the model never asked
the empty-string question and so never had an answer to turn into a scenario. The one earlier record with the same kind of
scenario is M51 run 6 (`.harness/evidence/M51/run6/records/02-ts-greet-title.json`, approved "greet with explicit empty
title behaves like no title" labelled `new`); that run stuck earlier, at the step-definition review, before the red gate
ran, so it says nothing about the send-back but shows the pattern is not one-off.

## 4. Code and requirement check

- **FR67 "Mislabelled scenarios go back"** (REQ:620-629): same scenario, same sign, two red-gate runs in a row → back to
  the proposer with the reason and trimmed output; the rewrite "passes FR78's scenario review as usual (up to 3
  rewrites)"; owner approves; fresh 4 attempts; at most 2 send-backs; the next such streak → *stuck*.
- **Code**: cap `MAX_MISLABEL_SEND_BACKS = 2` (J:117); streak tracking counts only attempts where the red gate actually
  ran, so a step-definition-review failure neither breaks nor extends a streak (J:1291-1295, J:1527-1532); send-back /
  stuck decision (J:1599-1647); sent-back note to the proposer (J:2582-2593, J:2870-2882); review rewrites capped at
  `MAX_REVIEW_REWRITES = 3` (J:68, loop at J:2557-2570).
- **Behaviour vs requirement, step by step**: cycle 1 streak = red-gate attempts 1-2 (07:06:34, 07:08:02) → send-back 1;
  cycle 2 streak = attempts 1 and 3 with attempt 2 a review failure in between (07:17:24, 07:19:01, 07:20:31) → send-back 2
  (allowed: J:1291-1295 comment; REQ:621 says "two red-gate runs in a row"); cycle 3 streak = attempts 1 and 3
  (07:25:13, 07:28:26) with 2 send-backs already → *stuck* (07:28:26.968Z). Each rewrite went through the scenario review
  "as usual" and the driver approved it, as FR67 and AC66's driver rule ("the script also approves a sent-back proposal",
  REQ:1283-1284) say. Proposal 2 was approved over a reviewer objection after 4 reviews, which FR78(A) allows (REQ:726-728).
- **Finding**: the server did exactly what FR67/FR78 say. Nothing it did is forbidden and nothing required is missing.
  The defect is in the agreed design: FR67 says the rewritten proposal is reviewed "as usual", and FR78(A) reviews labels
  by meaning ("behaviour this job adds", REQ:724-725; J:2848) without the project code or the red-gate evidence. When a
  behaviour is new in meaning but already passes (here: JavaScript ignoring an extra argument), the reviewer and the red
  gate disagree and the send-back loop cannot settle it: the proposer fixes the label, the reviewer un-fixes it, the red
  gate refuses it, until the cap makes the job stuck.

## 5. Class and evidence

CLASS: NEEDS_REQUIREMENT_CHANGE

**Rule that makes it likely:** FR67's send-back clause "The rewritten proposal passes FR78's scenario review as usual"
(REQ:624-625) together with FR78(A)'s label check judged without the red-gate result or project code (REQ:718-725;
J:2831-2834, J:2848). Once a scenario is "new in meaning but already passing", the reviewer overrules the proposer's
red-gate-informed correction every cycle, so the 2 send-backs are spent and the job ends stuck.

**For this class:**
- The proposer did the right thing after each send-back (calls 17, 33 → `keeps_working`); the reviewer reversed it each
  time (calls 18, 34), as it had before any send-back (call 6). 3 of 3 reviewer verdicts on a `keeps_working` empty-title
  scenario demanded `new`.
- The reviewer is never given the sent-back evidence (J:2831-2834 vs J:2870-2882; call 34 request), and FR67 does not ask
  for it to be. Temperature 0 and a fixed seed (REQ:736-737) make the same verdict repeat on near-identical input.
- So, once the empty-title scenario is in the proposal, the agreed rules leave close to no path to pass: this is not a
  one-off model slip that a second roll would undo inside the same job.

**Against MODEL_VARIANCE:** the packet's example of variance is "a proposer repeatedly labelling an already-working
behaviour as new". That is not what happened: the proposer labelled it correctly four times (calls 2, 5, 17, 33). The
wrong label came from the reviewer following its agreed rule, and it held across all three cycles. What *is* random is
the trigger: whether the questions step asks the empty-string question (only this run among M51zzc, M51zzf, M51zzi try 1
and try 2). So a no-change re-run would likely pass job 02 (see §6), but it would be passing by not meeting the problem,
not because the agreed route handles it.

**Against GAP_WITHIN_REQUIREMENTS:** every server action matches FR67/FR78 as written (§4): the cap of 2 (J:117), the
two-red-gate-runs streak rule (J:1291-1295, J:1527-1532), review-as-usual (J:2557-2570), stuck on the third streak
(J:1603-1613). No requirement says the reviewer must see the red-gate evidence or project code, or that a red-gate-proven
label may not be overruled. Adding either would change the agreed behaviour, so it is a requirement change, not a fix
within the requirements.

**Possible rule changes to put to the owner (named only, not decided or made):**
- (a) After a send-back, the scenario reviewer is shown the same sent-back note (which scenario passed or failed before
  the work), and told the red gate's result is a fact.
- (b) After a send-back, the reviewer may not fail a proposal for the label of a scenario the red gate has already
  proven, i.e. the red gate's result wins for that scenario.
- (c) Leave the rules and accept the risk: re-run with no change (allowed only if the owner says so, since this is not
  diagnosed as variance).

## 6. How often job 02 has passed (for the owner's re-run decision)

Records found under `.harness/evidence/` for job 02 (state from each record):

- Since the mislabel send-back existed (M51zza onward): M51zzc pass, M51zzf pass, M51zzi try 1 pass, M51zzi try 2 stuck → **3 of 4**.
- Since the scenario reviewer existed (M51 run 6 onward): run 6 stuck, run 7 stuck, run 8 stuck (both at step-definition
  review), run 9 pass, M51zn try 1 pass, M51zs pass, M51zy stuck, M51zzc pass, M51zzf pass, M51zzi try 1 pass, try 2
  stuck → 6 of 11; the last 4 under today's rules, 3 of 4.
- The empty-title scenario appeared in 2 of those 11 runs (M51 run 6, M51zzi try 2); job 02 failed both times.

In plain words: the problem only shows up when the AI happens to ask "what if the title is empty?" at the start. That
happened in about 1 run in 6 so far. When it does happen, the current rules make job 02 get stuck almost every time.
So a re-run with no change would probably pass job 02 (roughly 4 or 5 times in 6), but about 1 time in 6 it would hit the
same wall, on top of the chance that some other job slips.
