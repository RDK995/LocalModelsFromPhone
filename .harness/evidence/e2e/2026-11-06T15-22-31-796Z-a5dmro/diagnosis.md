# Diagnosis: Run 1 (e2e-front-end-screen), job 1 ran out of setup time after two full rounds of rejected checks

## Where it went wrong

Job 1 ("Scaffold Vite + React + Tailwind entry files") never finished setup. Setup means writing and proving the checks before planning starts. It stopped at 15:22:31, in the step-definition review of its second round of checks [job events `stuck` 15:22:31.426Z; `stuck.output` "Setup took longer than 30 minutes, during the step-definition review."; `stage` "checking"].

It stopped at the very end. The last step-definition review had just passed [model_calls[28] 15:22:31.426Z, reply `{"verdict": "pass"}`]. The only thing left was the red gate, which took about 1 second the time before [step_definition_review 15:20:51.480Z, then red_gate 15:20:52.587Z]. The limit was crossed during that last 41-second review call, at about 15:22:17.6 [setup_ms 1813809, so 13.8 s over 1800000; jobModel.ts:66]. The code checks the clock when a review call returns, so the job became stuck there [jobs.ts:3786, jobs.ts:670-682]. Whether the red gate would then have passed is not known.

How the 30.3 minutes were spent (job created 14:52:14.392Z, stuck 15:22:31.426Z):

| Stretch | Time | What happened |
|---|---|---|
| Questions | 14:52:14-14:52:42, 0.5 min | No questions [event `no_questions`]. |
| Checks round 1: proposals and reviews | 14:52:42-14:57:55, 5.2 min | 4 proposals, 4 reviews. All 4 reviews failed [scenario_review events 14:53:34, 14:55:15, 14:56:44, 14:57:54]. Proposal 1 was offered anyway, with the reviewer's objection on it [proposals[0].review_objection; jobs.ts:3594-3606]. |
| Owner wait 1 | 14:57:55-14:57:56, 1.4 s | The runner approved [event `approved` 14:57:56.386Z]. |
| Checks round 1: step definitions | 14:57:56-15:11:51, 13.9 min | 4 writing attempts, all failed. Then the checks were sent back as untestable [event `checks_sent_back_untestable` 15:11:51.612Z; jobs.ts:2061-2064]. |
| Checks round 2: proposals and reviews | 15:11:51-15:17:08, 5.3 min | 4 proposals, 4 reviews. All 4 failed again [scenario_review events 15:12:56, 15:14:13, 15:15:31, 15:17:07]. Proposal 2 was offered with an objection [proposals[1].review_objection]. |
| Owner wait 2 | 15:17:07-15:17:09, 1.8 s | The runner approved [event `approved` 15:17:09.389Z]. |
| Checks round 2: step definitions | 15:17:09-15:22:31, 5.4 min | Attempt 1 failed the typecheck. Attempt 2 failed the red gate. Attempt 3 passed its review just as the time ran out. |

In total there were 29 model calls taking 24.9 minutes [model_calls durations: questions 1 call 0.5 min; proposal 8 calls 4.4 min; scenario_review 8 calls 6.1 min; step_definitions 7 calls 8.6 min; step_definition_review 5 calls 5.4 min]. The other 5.4 minutes are gaps between calls. They fall before step-definition calls and before the first round-2 proposal [gaps of 98.5 s, 40.1 s, 41.2 s, 56.5 s, 54.3 s, 24.6 s]. That is lint, typecheck, worktree work and loading the other model back in. These inputs do not let me split that time exactly.

## Why

The clock is not the fault. The time spent waiting on the owner was left out, as it should be. The clock paused when each proposal was offered [jobs.ts:3636-3637] and started again on approval [jobs.ts:1532]. Wall time was 1817.0 s and setup time was 1813.8 s, so 3.2 s was left out [setup_ms vs created_at/stuck time]. That matches the two approval waits of 1.4 s and 1.8 s. The feature's 419 s of questions happened before the job was created, so they were not counted [report.md "questions: 418.8 s"; created_at 14:52:14].

The owner's real server was not busy. It got only GET polls the whole time, with no other requests [real-server.jsonl: 152 lines, all `"method":"GET"`; runner.log 14:44:04 "it was never busy"].

The model calls were not slow enough on their own to break the limit. A clean pass needs about one proposal (15-45 s), one review (35-65 s), one step-definition write (50-95 s), one review (40-90 s) and the red gate (about 1 s). That is about 4-5 minutes [model_calls durations]. Round 2's checks went from approval to a passing review in 3.7 minutes, including two failed attempts [15:17:09 to 15:20:51]. So 30 minutes is room for about one send-back cycle, not two.

The time went on loops of rejected work. These are the causes, biggest first:

1. **An untestable scenario was approved and went on to fail the tests. About 19 minutes (13.9 + 5.3).** This was partly the model's answer and partly the code. The proposer kept writing a scenario that starts the dev server and fetches localhost. The written rule forbids that [proposals[0] scenario "dev server starts and serves index.html with React and Tailwind", step "When I run bun run dev in background and wait 5 seconds"; provableCheckRule.ts:5-7]. The reviewer caught it with `untestable: true` [proposals[0].review_objection]. But after the last allowed review, the code offers the proposal anyway with the objection attached [jobs.ts:3594-3606]. The special send-back for untestable checks only covers the job's fixed feature checks, and this scenario was the job's own [jobs.ts:3570-3576; the feature checks are "vite.config.ts uses the Vite React plugin" and "index.html loads Tailwind directives and the /src/main.tsx module", feature.json job_list.checks[0..1]]. The runner approves whatever it is offered [e2e-runner.ts:368-374], so the untestable scenario went ahead. Round 1's step definitions then failed on it:
   - attempt 1: lint errors, all in `features/steps/serverSetup.ts`, the dev-server steps [step_file_checks 15:00:53];
   - attempts 3 and 4: the review failed on the step "the response body contains a link tag with href matching /tailwind.css/" from that same scenario [step_definition_review 15:08:07, 15:11:51].

   Attempt 2's failure, and half of attempt 3's, was the reviewer changing its mind about quote marks. First it wanted single quotes, then it called single quotes wrong [step_definition_review 15:04:22 vs 15:08:07]. That was the model's answer. Running out of all 4 attempts used up the one untestable send-back [jobs.ts:2061-2064]. That forced all of round 2.

2. **The scenario reviewer never passed anything: 8 reviews, 8 fails. About 7-8 minutes beyond the 1-2 minutes one passing review round would take.** This comes from the review rules (the prompt), plus a gap in what the code tells the reviewer.
   - The reviewer is not told which scenarios are the job's fixed feature checks. The proposer is told that it must not change them [featureHandoff.ts:34-35, "already included in your proposal exactly as approved... do not write them again"]. The reviewer's prompt has no such note [jobs.ts:3872-3912; review request in model_calls[4] has no "feature check" text]. So round-1 reviews 2 and 3 failed the fixed checks on rule (3) and rule (4), and the proposer was not allowed to fix them [scenario_review 14:55:15, 14:56:44: "index.html loads Tailwind directives and the /src/main.tsx module: ... not a plain sentence ... implementation details"].
   - For a scaffolding job, two rules work against each other. Rule (7) only allows checks that read files, run the project's commands or call its code. A server is not allowed [jobs.ts:3902; provableCheckRule.ts:5-7]. Rule (3) fails "code or implementation detail" [jobs.ts:3897]. The reviewer read "the file contains `@vitejs/plugin-react`" as implementation detail. So every file-content check failed [scenario_review 15:14:13 "tests the existence and content of a configuration file rather than the behaviour"; 15:17:07 "tests implementation details ... rather than behaviour"]. Every dev-server check failed under rule (7) [15:15:31]. Nothing could pass. None of the worked examples covers a config or scaffolding request [reviewExamples.ts:7-13].

3. **Round 2's step definitions: smaller mistakes in the model's answers. About 3 minutes beyond a clean pass.**
   - Attempt 1 imported a package that is not installed [step_file_checks 15:18:53: "Cannot find module 'vscode-uri'"].
   - Attempt 2 failed the red gate. The step text `plugins: "[react()]"` contains `()`, which Cucumber reads as an empty optional [red_gate 15:20:52: "An optional must contain some text"]. The proposer's step wording caused that.
   - Attempt 3 passed its review just after the limit had been reached.

No stage was repeated needlessly by the code, apart from the design choice in cause 1. Each repeat followed a failed check, as the code says it should.

## Proposed fix

**Recommended: do not offer a scenario the last review marked untestable.** This is in `proposeScenarios`, at the branch where review rewrites run out and the objection is attached [jobs.ts:3594-3606]. Before the proposal is offered, remove every scenario that is not a fixed feature check and whose reason has `untestable: true`. Record each removed scenario and its reason on the proposal, and show them in the objection so the owner sees what was dropped. If nothing is left after removal, use the existing "no usable proposal" stuck path. In this run, the dev-server scenario would have been dropped before approval. Round 1's step definitions would most likely have passed by attempt 4, because that attempt's only review reason was the dev-server step [step_definition_review 15:11:51]. That would have saved about 19 minutes.

Test: in the jobs test suite, add a test with a stubbed reviewer. It fails all 4 reviews with one `untestable: true` reason on a job-written scenario, and one ordinary reason on another scenario. Check that:
- the offered proposal's `feature` and `approved_scenarios` leave out the untestable scenario;
- they keep the other scenario and any feature checks;
- the removal is recorded on the proposal.

Cost: the owner can no longer approve a scenario the reviewer judged untestable, even one they think is fine. If the reviewer is wrong about rule (7), a real check is silently made smaller, and the owner only sees that in the recorded note. It also changes what the owner is shown before approval, so this is a product decision.

Alternative (one sentence): change the scenario review prompt [jobs.ts:3872-3912]. It would name the fixed feature checks and tell the reviewer not to fail them on rules (3) and (4). It would also add a worked example where reading a required config file's contents counts as behaviour for a scaffolding request. This targets cause 2 (about 7-8 minutes) and is checked by a review-prompt test and a live re-run. Raising the 30-minute limit is not recommended. These loops would still happen, and a stuck job would take longer to notice.
