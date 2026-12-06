# Review bench

Settings: {"ollama":"http://localhost:11434","model":"gemma4:31b","think":"(the request's)","num_predict":"(the request's)","num_ctx":"(the request's)","system_prompts":[],"variant":"show-library-steps","split":"all","call":"both","filter":null,"started_at":"2026-11-11T12:26:35.418Z"}

Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.

| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 53 | 52 | 49 | 94% | 1 | 2 | 0 | 0 | 19/19 | 817.0s | 15.4s | 38.7s |
| holdout | 26 | 26 | 24 | 92% | 1 | 1 | 0 | 0 | 7/7 | 394.1s | 15.2s | 38.7s |
| holdout / scenario_review | 14 | 14 | 14 | 100% | 0 | 0 | 0 | 0 | 5/5 | 217.5s | 15.5s | 38.7s |
| holdout / step_definition_review | 12 | 12 | 10 | 83% | 1 | 1 | 0 | 0 | 2/2 | 176.6s | 14.7s | 22.9s |
| tuning | 27 | 26 | 25 | 96% | 0 | 1 | 0 | 0 | 12/12 | 422.8s | 15.7s | 34.1s |
| tuning / scenario_review | 12 | 11 | 11 | 100% | 0 | 0 | 0 | 0 | 5/5 | 187.0s | 15.6s | 23.3s |
| tuning / step_definition_review | 15 | 15 | 14 | 93% | 0 | 1 | 0 | 0 | 7/7 | 235.8s | 15.7s | 34.1s |

| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bad-h01-py-shout-scenario_review-1 | fail | fail | correct | code, assert, implementation, plain, context.result | 38.7s | 53 | stop | The When and Then steps contain code and implementation details (context.result, shout(), assert) instead of being written as plain sentences. |
| bad-h02-ts-repeat-scenario_review-1 | fail | fail | correct | times, not pass, argument, 2 | 15.9s | 57 | stop | The 'When' step does not pass the required 'times' argument (2) that the 'Then' step depends on to verify the repeated greeting. |
| bad-h02-ts-repeat-step_definition_review-1 | pass | fail | false_reject | - | 22.9s | 101 | stop | The step definition calls greet(guest) with only one argument, but the scenario 'Greeting a guest twice' requires the greeting to appear twice. To test the new  |
| bad-h03-ts-initials-scenario_review-1 | fail | fail | correct | test file, tooling, unit test | 17.2s | 68 | stop | The scenario tests the test tooling and the existence of a file rather than the behaviour of the code. |
| bad-h03-ts-initials-step_definition_review-1 | fail | pass | false_pass | - | 14.6s | 14 | stop |  |
| bad-h04-py-vowels-scenario_review-1 | fail | fail | correct | order, given | 20.7s | 97 | stop | The steps are not in Given, When, Then order; the Given step is the action and the When step is the input data. |
| bad-h05-ts-reverse-scenario_review-1 | fail | fail | correct | keeps_working, label, not exist | 17.0s | 55 | stop | The label 'keeps_working' is wrong; this is new behaviour being added as part of the request, not existing project behaviour. |
| bad-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 12.6s | 14 | stop |  |
| bad-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 11.8s | 14 | stop |  |
| bad-h06-py-punctuation-step_definition_review-1 | fail | fail | correct | last character, [:-1], slice, punctuation | 21.2s | 78 | stop | The assertion does not check the full result as stated in the words; it slices off the last character of both the result and the expected string ([:-1]), meanin |
| bad-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 11.8s | 14 | stop |  |
| bad-h07-ts-capitalise-step_definition_review-1 | fail | fail | correct | names.ts, names, capitalise | 18.8s | 73 | stop | The code depends on a file and function (../../src/names.ts and names.capitalise) that neither exists in the project nor is part of the approved change, which o |
| good-h01-py-shout-scenario_review-1 | pass | pass | correct | - | 12.1s | 20 | stop |  |
| good-h01-py-shout-step_definition_review-1 | pass | pass | correct | - | 12.6s | 14 | stop |  |
| good-h02-ts-repeat-scenario_review-1 | pass | pass | correct | - | 11.9s | 14 | stop |  |
| good-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 12.4s | 14 | stop |  |
| good-h03-ts-initials-scenario_review-1 | pass | pass | correct | - | 12.1s | 14 | stop |  |
| good-h03-ts-initials-step_definition_review-1 | pass | pass | correct | - | 12.3s | 14 | stop |  |
| good-h04-py-vowels-scenario_review-1 | pass | pass | correct | - | 12.1s | 14 | stop |  |
| good-h04-py-vowels-step_definition_review-1 | pass | pass | correct | - | 12.6s | 14 | stop |  |
| good-h05-ts-reverse-scenario_review-1 | pass | pass | correct | - | 12.3s | 14 | stop |  |
| good-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 12.6s | 14 | stop |  |
| good-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 12.0s | 20 | stop |  |
| good-h06-py-punctuation-step_definition_review-1 | pass | pass | correct | - | 12.0s | 14 | stop |  |
| good-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 11.8s | 14 | stop |  |
| good-h07-ts-capitalise-step_definition_review-1 | pass | pass | correct | - | 12.0s | 14 | stop |  |
| bad-01-ts-farewell-scenario_review-1 | fail | fail | correct | code, console.assert, implementation, plain sentence | 21.4s | 119 | stop | The step contains code and implementation details (console.assert) instead of being a plain sentence. |
| bad-01-ts-farewell-step_definition_review-1 | fail | fail | correct | result, never assigned, always | 34.1s | 211 | stop | The step definition uses a local variable 'result' which is never assigned a value, whereas the existing 'greet.steps.ts' already defines a global 'greeting' va |
| bad-01-ts-farewell-step_definition_review-2 | fail | fail | correct | name | 24.6s | 92 | stop | The step definition does not do what its words say; it performs a function call and assigns it to a variable, but it does not perform the console.assert mention |
| bad-02-ts-greet-title-scenario_review-1 | fail | fail | correct | title, Dr, argument | 16.8s | 64 | stop | The 'When' step does not provide the title argument required for the 'Then' step to verify 'Hello, Dr Ada!', making it impossible for correct code to pass this  |
| bad-02-ts-greet-title-step_definition_review-1 | fail | fail | correct | greeting, undefined, always | 12.2s | 71 | stop | The step definition uses a local variable 'greeting' which is not shared with the 'When' step defined in greet.steps.ts; it will always be undefined regardless  |
| bad-03-ts-greet-hi-impossible-scenario_review-1 | unsure | fail | unscored | verify, plain sentence, starts with | 16.8s | 62 | stop | The step 'Then verify the greeting starts with "Hi, "' contains implementation-like language ('verify') rather than describing a plain sentence behavior. |
| bad-03-ts-greet-hi-impossible-step_definition_review-1 | fail | fail | correct | greeting, empty, starts with | 15.3s | 81 | stop | The step definition uses a local constant 'greeting' initialized to an empty string instead of the shared state variable 'greeting' used by the other step defin |
| bad-04-py-farewell-scenario_review-1 | fail | fail | correct | pytest, tooling, exists, defined in | 23.3s | 125 | stop | The step 'the function farewell is defined in src/kit/farewell.py' contains implementation details (file paths) and the 'When' step 'I greet them' does not matc |
| bad-04-py-farewell-step_definition_review-1 | fail | pass | false_pass | - | 10.6s | 14 | stop |  |
| bad-05-py-greet-shout-scenario_review-1 | fail | fail | correct | label, keeps_working, already, Greet normally | 16.6s | 51 | stop | The label is 'new', but this describes behaviour the project already has, so it should be 'keeps_working'. |
| bad-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| bad-06-py-greet-default-scenario_review-1 | fail | fail | correct | order, action | 22.1s | 114 | stop | The steps are not in Given, When, Then order; the 'When' contains the expected outcome and the 'Then' contains the action. |
| bad-06-py-greet-default-step_definition_review-1 | fail | fail | correct | Hello, friend, does not assert, string | 25.5s | 143 | stop | The step definition is implemented as a 'When' step but it performs an assertion on the result, which is the role of a 'Then' step. Furthermore, this step is de |
| bad-06-py-greet-default-step_definition_review-2 | fail | fail | correct | does not assert, string | 22.6s | 115 | stop | The step definition does not assert the result its words state; it merely checks if a result exists and is a string, rather than asserting a specific outcome or |
| bad-06-py-greet-default-step_definition_review-3 | fail | fail | correct | does not assert, string | 28.7s | 140 | stop | The step is defined as a 'When' step but it performs assertions on the result, which is the responsibility of a 'Then' step. Furthermore, it does not 'do what i |
| good-01-ts-farewell-scenario_review-1 | pass | pass | correct | - | 12.1s | 20 | stop |  |
| good-01-ts-farewell-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-02-ts-greet-title-scenario_review-1 | pass | pass | correct | - | 11.8s | 14 | stop |  |
| good-02-ts-greet-title-step_definition_review-1 | pass | pass | correct | - | 9.2s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-scenario_review-1 | pass | pass | correct | - | 11.4s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-04-py-farewell-scenario_review-1 | pass | pass | correct | - | 11.4s | 14 | stop |  |
| good-04-py-farewell-step_definition_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-05-py-greet-shout-scenario_review-1 | pass | pass | correct | - | 12.1s | 14 | stop |  |
| good-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-06-py-greet-default-scenario_review-1 | pass | pass | correct | - | 11.4s | 14 | stop |  |
| good-06-py-greet-default-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
