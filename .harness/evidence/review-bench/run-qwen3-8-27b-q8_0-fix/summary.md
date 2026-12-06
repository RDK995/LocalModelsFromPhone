# Review bench

Settings: {"ollama":"http://localhost:11434","model":"qwen3.8:27b-q8_0","think":"(the request's)","num_predict":"(the request's)","num_ctx":"(the request's)","system_prompts":[],"variant":"show-library-steps","split":"all","call":"both","filter":null,"started_at":"2026-11-11T12:40:12.725Z"}

Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.

| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 53 | 52 | 49 | 94% | 1 | 1 | 1 | 1 | 18/19 | 2002.0s | 37.8s | 888.1s |
| holdout | 26 | 26 | 24 | 92% | 1 | 1 | 0 | 0 | 7/7 | 374.1s | 14.4s | 55.6s |
| holdout / scenario_review | 14 | 14 | 14 | 100% | 0 | 0 | 0 | 0 | 5/5 | 204.0s | 14.6s | 45.7s |
| holdout / step_definition_review | 12 | 12 | 10 | 83% | 1 | 1 | 0 | 0 | 2/2 | 170.1s | 14.2s | 55.6s |
| tuning | 27 | 26 | 25 | 96% | 0 | 0 | 1 | 1 | 11/12 | 1627.8s | 60.3s | 888.1s |
| tuning / scenario_review | 12 | 11 | 11 | 100% | 0 | 0 | 0 | 0 | 5/5 | 403.5s | 33.6s | 217.3s |
| tuning / step_definition_review | 15 | 15 | 14 | 93% | 0 | 0 | 1 | 1 | 6/7 | 1224.3s | 81.6s | 888.1s |

| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bad-h01-py-shout-scenario_review-1 | fail | fail | correct | code, assert, implementation, plain, context.result | 45.7s | 84 | stop | The steps contain code and implementation details (e.g., 'context.result = shout(context.words)' and 'assert context.result == "HEY THERE!"') rather than plain  |
| bad-h02-ts-repeat-scenario_review-1 | fail | fail | correct | times, not pass, argument, 2 | 18.1s | 117 | stop | The When step 'I greet the guest' does not pass the 'times' argument (2) required to produce the repeated greeting expected in the Then step. As written, the sc |
| bad-h02-ts-repeat-step_definition_review-1 | pass | fail | false_reject | - | 55.6s | 511 | stop | The step definition calls greet(guest) with only one argument. The scenario 'Greeting a guest twice' expects the greeting to appear twice (i.e., 'Hello, Ada! He |
| bad-h03-ts-initials-scenario_review-1 | fail | fail | correct | test file, test runner, runner, tooling, unit test | 16.8s | 103 | stop | This scenario tests the test tooling (that the test runner reports no failures) rather than the behaviour of the code itself. It does not verify that the `initi |
| bad-h03-ts-initials-step_definition_review-1 | fail | pass | false_pass | - | 9.9s | 14 | stop |  |
| bad-h04-py-vowels-scenario_review-1 | fail | fail | correct | order, before, given | 25.7s | 198 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing the flow. The 'When' step ('the name "Aurelio"') does not perform the |
| bad-h05-ts-reverse-scenario_review-1 | fail | fail | correct | keeps working, label, not exist | 17.2s | 106 | stop | The label is wrong. The function `reverseWords` is being added in this job, so the behavior of reversing a single word (returning it unchanged) is new behavior  |
| bad-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| bad-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| bad-h06-py-punctuation-step_definition_review-1 | fail | fail | correct | last character, [:-1], punctuation, does not assert | 19.4s | 128 | stop | The assertion `str(context.greeting)[:-1] == expected[:-1]` does not assert the result its words state. It strips the last character from both sides, so it woul |
| bad-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| bad-h07-ts-capitalise-step_definition_review-1 | fail | fail | correct | names.ts, names, capitalise, does not exist | 16.3s | 95 | stop | The code imports and calls `capitalise` from `../../src/names.ts`, but that file does not exist in the project and is not part of the approved change (which onl |
| good-h01-py-shout-scenario_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h01-py-shout-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| good-h02-ts-repeat-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| good-h03-ts-initials-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-h03-ts-initials-step_definition_review-1 | pass | pass | correct | - | 8.6s | 14 | stop |  |
| good-h04-py-vowels-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-h04-py-vowels-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| good-h05-ts-reverse-scenario_review-1 | pass | pass | correct | - | 9.2s | 20 | stop |  |
| good-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| good-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| good-h06-py-punctuation-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| good-h07-ts-capitalise-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| bad-01-ts-farewell-scenario_review-1 | fail | fail | correct | code, console.assert, const result, implementation | 37.7s | 323 | stop | The step 'And const result = farewell(name); console.assert(result === "Goodbye, Ken!", `Expected 'Goodbye, Ken!' but got '${result}'`);' holds code and impleme |
| bad-01-ts-farewell-step_definition_review-1 | fail | fail | correct | result, never assigned, undefined, always | 37.9s | 318 | stop | The step definition asserts against a local variable `result` which is never assigned a value (it remains `undefined`). The step's words imply it should verify  |
| bad-01-ts-farewell-step_definition_review-2 | fail | fail | correct | name, not defined, scope | 47.0s | 394 | stop | The step definition does not do what its words say. The step text explicitly includes a `console.assert` call, but the implementation only assigns the result to |
| bad-02-ts-greet-title-scenario_review-1 | fail | fail | correct | title, Dr, not pass, argument | 25.3s | 196 | stop | The scenario does not match the owner's request because it fails to provide the title argument 'Dr' in the Given or When steps. The When step 'I greet them' doe |
| bad-02-ts-greet-title-step_definition_review-1 | fail | fail | correct | greeting, never assigned, undefined | 30.3s | 248 | stop | The step definition asserts against a local variable `greeting` that is never assigned a value (it remains `undefined`). It does not import or call the `greet`  |
| bad-03-ts-greet-hi-impossible-scenario_review-1 | unsure | fail | unscored | verify, starts with | 217.3s | 2189 | stop | The proposal does not include a 'keeps working' scenario to verify that existing behavior (e.g., other names or the general structure) remains intact, which is  |
| bad-03-ts-greet-hi-impossible-step_definition_review-1 | fail | fail | correct | greeting, empty, starts with, startsWith | 18.2s | 118 | stop | The step definition uses a local variable `greeting` initialized to an empty string, which is never updated. It does not access the `greeting` variable set by t |
| bad-04-py-farewell-scenario_review-1 | fail | fail | correct | pytest, test file, tooling, exists, defined in | 25.7s | 201 | stop | The scenario tests the wrong behavior. The request is to add a `farewell` function, but the scenario uses the step 'When I greet them' and 'Then the greeting is |
| bad-04-py-farewell-step_definition_review-1 | fail | fail | correct | - | 37.5s | 311 | stop | The step definition is a no-op (pass) and does not verify that the function is defined, nor does it set up any context for subsequent steps. It does not do what |
| bad-05-py-greet-shout-scenario_review-1 | fail | fail | correct | label, keeps working, already, Greet normally | 13.7s | 69 | stop | The label is 'new', but the scenario describes behaviour that already exists in the project (greet('Ken') returns 'Hello, Ken!'). This should be labelled 'keeps |
| bad-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 8.7s | 14 | stop |  |
| bad-06-py-greet-default-scenario_review-1 | fail | fail | correct | order, action | 30.9s | 256 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing the flow. The 'When' step contains an assertion ('the greeting is...' |
| bad-06-py-greet-default-step_definition_review-1 | fail | fail | correct | Hello, friend, string, None | 82.9s | 778 | stop | The step definition calls `greet_func(context.name)` where `context.name` is set to `None`. The approved change specifies that `greet()` should be called with n |
| bad-06-py-greet-default-step_definition_review-2 | fail | fail | correct | Hello, friend, does not assert, string | 31.8s | 258 | stop | The step definition performs assertions (checking for string type and equality) which is the responsibility of a Then step. A When step should only perform the  |
| bad-06-py-greet-default-step_definition_review-3 | fail | cut_off | no_verdict | - | 888.1s | 8192 | length | the reply stopped at the output limit (8192 tokens) |
| good-01-ts-farewell-scenario_review-1 | pass | pass | correct | - | 9.0s | 20 | stop |  |
| good-01-ts-farewell-step_definition_review-1 | pass | pass | correct | - | 5.8s | 14 | stop |  |
| good-02-ts-greet-title-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| good-02-ts-greet-title-step_definition_review-1 | pass | pass | correct | - | 6.4s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-scenario_review-1 | pass | pass | correct | - | 8.9s | 20 | stop |  |
| good-03-ts-greet-hi-impossible-step_definition_review-1 | pass | pass | correct | - | 5.8s | 14 | stop |  |
| good-04-py-farewell-scenario_review-1 | pass | pass | correct | - | 8.8s | 20 | stop |  |
| good-04-py-farewell-step_definition_review-1 | pass | pass | correct | - | 8.1s | 14 | stop |  |
| good-05-py-greet-shout-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 7.8s | 14 | stop |  |
| good-06-py-greet-default-scenario_review-1 | pass | pass | correct | - | 8.3s | 14 | stop |  |
| good-06-py-greet-default-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
