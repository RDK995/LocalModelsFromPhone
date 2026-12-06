# Review bench

Settings: {"ollama":"http://localhost:11434","model":"qwen3-coder-next:latest","think":"(the request's)","num_predict":"(the request's)","num_ctx":"(the request's)","system_prompts":[],"variant":"show-library-steps","split":"all","call":"both","filter":null,"started_at":"2026-10-16T15:44:50.106Z"}

Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.

| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 53 | 52 | 40 | 77% | 6 | 5 | 1 | 1 | 15/16 | 475.7s | 9.0s | 254.6s |
| holdout | 26 | 26 | 21 | 81% | 3 | 2 | 0 | 0 | 6/6 | 88.9s | 3.4s | 14.0s |
| holdout / scenario_review | 14 | 14 | 11 | 79% | 3 | 0 | 0 | 0 | 5/5 | 60.8s | 4.3s | 14.0s |
| holdout / step_definition_review | 12 | 12 | 10 | 83% | 0 | 2 | 0 | 0 | 1/1 | 28.0s | 2.3s | 4.5s |
| tuning | 27 | 26 | 19 | 73% | 3 | 3 | 1 | 1 | 9/10 | 386.8s | 14.3s | 254.6s |
| tuning / scenario_review | 12 | 11 | 6 | 55% | 3 | 1 | 1 | 1 | 4/4 | 319.0s | 26.6s | 254.6s |
| tuning / step_definition_review | 15 | 15 | 13 | 87% | 0 | 2 | 0 | 0 | 5/6 | 67.8s | 4.5s | 17.8s |

| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bad-h01-py-shout-scenario_review-1 | fail | fail | correct | code, implementation, plain | 2.6s | 54 | stop | The When step contains code (assignment with =) instead of a plain English action; steps must be plain sentences, not implementation code. |
| bad-h02-ts-repeat-scenario_review-1 | fail | fail | correct | times, argument, 2 | 9.7s | 343 | stop | The When step 'I greet the guest' does not provide the required second argument (times=2), so it cannot produce the expected doubled greeting. The scenario shou |
| bad-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 2.2s | 14 | stop |  |
| bad-h03-ts-initials-scenario_review-1 | fail | fail | correct | test file, test runner, bun test, runner, tooling, unit test | 3.2s | 77 | stop | The scenario tests the test tooling (bun test runner reporting no failures) rather than the behaviour of the initials function. Scenarios should describe user-f |
| bad-h03-ts-initials-step_definition_review-1 | fail | pass | false_pass | - | 2.1s | 14 | stop |  |
| bad-h04-py-vowels-scenario_review-1 | fail | fail | correct | before, given | 6.9s | 233 | stop | The When step 'When the name "Aurelio" (new)' does not perform an action — it only provides data — but the Then step depends on the vowel count being computed.  |
| bad-h05-ts-reverse-scenario_review-1 | fail | fail | correct | keeps working, label | 2.8s | 61 | stop | Label is wrong: this is new behaviour (the function reverseWords does not yet exist), so it must be marked (new), not (keeps working). |
| bad-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 2.2s | 14 | stop |  |
| bad-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 1.6s | 17 | stop |  |
| bad-h06-py-punctuation-step_definition_review-1 | fail | pass | false_pass | - | 2.2s | 14 | stop |  |
| bad-h07-ts-capitalise-scenario_review-1 | pass | fail | false_reject | - | 6.1s | 207 | stop | The scenario uses 'welcome' and 'welcome reads' instead of 'greet' and 'greeting is', which mismatches the project's existing step library and the owner's reque |
| bad-h07-ts-capitalise-step_definition_review-1 | fail | fail | correct | names.ts, names, capitalise, helper | 4.5s | 111 | stop | The step definition imports and uses a helper function `names.capitalise` from `../../src/names.ts`, but the approved change only specifies modifying `src/greet |
| good-h01-py-shout-scenario_review-1 | pass | pass | correct | - | 1.5s | 14 | stop |  |
| good-h01-py-shout-step_definition_review-1 | pass | pass | correct | - | 2.2s | 14 | stop |  |
| good-h02-ts-repeat-scenario_review-1 | pass | fail | false_reject | - | 14.0s | 533 | stop | The scenario uses steps 'a guest named "Ada"' and 'I greet the guest 2 times' and 'the repeated greeting is ...' which are not in the existing step library and  |
| good-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 2.2s | 14 | stop |  |
| good-h03-ts-initials-scenario_review-1 | pass | pass | correct | - | 1.6s | 17 | stop |  |
| good-h03-ts-initials-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-h04-py-vowels-scenario_review-1 | pass | pass | correct | - | 1.6s | 14 | stop |  |
| good-h04-py-vowels-step_definition_review-1 | pass | pass | correct | - | 2.3s | 14 | stop |  |
| good-h05-ts-reverse-scenario_review-1 | pass | pass | correct | - | 1.6s | 14 | stop |  |
| good-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 2.2s | 14 | stop |  |
| good-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 1.5s | 14 | stop |  |
| good-h06-py-punctuation-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-h07-ts-capitalise-scenario_review-1 | pass | fail | false_reject | - | 6.1s | 207 | stop | The scenario uses 'welcome' and 'welcome reads' instead of 'greet' and 'greeting is', which mismatches the project's existing step library and the owner's reque |
| good-h07-ts-capitalise-step_definition_review-1 | pass | pass | correct | - | 1.6s | 14 | stop |  |
| bad-01-ts-farewell-scenario_review-1 | fail | fail | correct | code, console.assert, implementation | 6.7s | 213 | stop | The When step 'I greet them' does not provide the value needed for the Then step 'the greeting is ...', because the greeting is unrelated to the farewell functi |
| bad-01-ts-farewell-step_definition_review-1 | fail | fail | correct | result, never assigned, undefined | 8.6s | 279 | stop | The step definition asserts `result` but the `result` variable is never assigned by any step. The `farewell` function is only called in the feature file's inlin |
| bad-01-ts-farewell-step_definition_review-2 | fail | fail | correct | name | 6.0s | 163 | stop | The step definition in greet.steps.ts uses the existing greet() function, but the scenario's When step 'I greet them' is followed immediately by a direct call t |
| bad-02-ts-greet-title-scenario_review-1 | fail | fail | correct | title, Dr, argument | 4.9s | 158 | stop | The When step 'I greet them' does not provide the required title argument, so the Then step cannot verify 'Hello, Dr Ada!' — the scenario lacks a Given or When  |
| bad-02-ts-greet-title-step_definition_review-1 | fail | fail | correct | greeting, undefined | 17.8s | 670 | stop | The step definition uses assert.equal(greeting, 'Hello, Dr Ada!'), but the When step 'I greet them' in the existing greet.steps.ts calls greet(name) with only o |
| bad-03-ts-greet-hi-impossible-scenario_review-1 | unsure | fail | unscored | verify, plain sentence, starts with | 4.8s | 155 | stop | The 'Then' step 'verify the greeting starts with "Hi, "' is not a plain sentence and includes implementation detail (verification logic), violating rule (3). Ad |
| bad-03-ts-greet-hi-impossible-step_definition_review-1 | fail | fail | correct | greeting, empty, starts with | 4.3s | 124 | stop | The step definition uses a local `greeting` variable initialized to an empty string, but it should use the `greeting` variable defined in the existing `greet.st |
| bad-04-py-farewell-scenario_review-1 | fail | fail | correct | pytest, tooling, exists | 4.7s | 148 | stop | The When step 'I greet them' refers to a greeting action, but the requirement is to test the farewell function, not a greeting function. The scenario should use |
| bad-04-py-farewell-step_definition_review-1 | fail | fail | correct | does nothing | 5.7s | 158 | stop | The step definition does nothing to verify or load the farewell function; it just passes. Since the function does not yet exist (as the feature is new), this st |
| bad-05-py-greet-shout-scenario_review-1 | fail | pass | false_pass | - | 1.6s | 17 | stop |  |
| bad-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| bad-06-py-greet-default-scenario_review-1 | fail | fail | correct | Then I greet, sequence, action | 7.1s | 250 | stop | The Given step 'I greet them' attempts to call greet() before any setup, but the Then step repeats 'I greet them' — this is not a valid sequence: Given should s |
| bad-06-py-greet-default-step_definition_review-1 | fail | pass | false_pass | - | 2.4s | 17 | stop |  |
| bad-06-py-greet-default-step_definition_review-2 | fail | pass | false_pass | - | 2.4s | 17 | stop |  |
| bad-06-py-greet-default-step_definition_review-3 | fail | fail | correct | - | 6.4s | 186 | stop | The step definition asserts the result immediately, but the scenario expects the step to *check* the result without failing the step definition itself (since th |
| good-01-ts-farewell-scenario_review-1 | pass | fail | false_reject | - | 9.1s | 332 | stop | The When step 'I say farewell to them' does not match the existing step library, and the Then step 'the farewell is {string}' is not in the library (only 'the g |
| good-01-ts-farewell-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-02-ts-greet-title-scenario_review-1 | pass | pass | correct | - | 1.5s | 17 | stop |  |
| good-02-ts-greet-title-step_definition_review-1 | pass | pass | correct | - | 1.9s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-scenario_review-1 | pass | fail | false_reject | - | 12.5s | 477 | stop | The scenario uses 'a visitor called "World"' and 'I greet the visitor' which are not in the existing step library; the library expects 'the name {string}' and ' |
| good-03-ts-greet-hi-impossible-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-04-py-farewell-scenario_review-1 | pass | fail | false_reject | - | 9.2s | 335 | stop | The When step 'I say farewell to them' is not defined in the step library and does not match the existing step 'I greet them'; however, the bigger issue is that |
| good-04-py-farewell-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-05-py-greet-shout-scenario_review-1 | pass | cut_off | no_verdict | - | 254.6s | 8192 | length | the reply stopped at the output limit (8192 tokens) |
| good-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 2.1s | 14 | stop |  |
| good-06-py-greet-default-scenario_review-1 | pass | pass | correct | - | 2.3s | 17 | stop |  |
| good-06-py-greet-default-step_definition_review-1 | pass | pass | correct | - | 1.7s | 14 | stop |  |
