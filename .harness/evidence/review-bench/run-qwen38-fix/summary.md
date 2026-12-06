# Review bench

Settings: {"ollama":"http://localhost:11434","model":"qwen3.8:27b","think":"(the request's)","num_predict":"(the request's)","num_ctx":"(the request's)","system_prompts":[],"variant":"show-library-steps","split":"all","call":"both","filter":null,"started_at":"2026-10-16T16:05:25.410Z"}

Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.

| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 53 | 52 | 50 | 96% | 1 | 1 | 0 | 0 | 18/20 | 793.2s | 15.0s | 79.8s |
| holdout | 26 | 26 | 24 | 92% | 1 | 1 | 0 | 0 | 7/7 | 347.7s | 13.4s | 79.8s |
| holdout / scenario_review | 14 | 14 | 14 | 100% | 0 | 0 | 0 | 0 | 5/5 | 161.4s | 11.5s | 19.7s |
| holdout / step_definition_review | 12 | 12 | 10 | 83% | 1 | 1 | 0 | 0 | 2/2 | 186.3s | 15.5s | 79.8s |
| tuning | 27 | 26 | 26 | 100% | 0 | 0 | 0 | 0 | 11/13 | 445.5s | 16.5s | 57.8s |
| tuning / scenario_review | 12 | 11 | 11 | 100% | 0 | 0 | 0 | 0 | 5/5 | 175.9s | 14.7s | 23.9s |
| tuning / step_definition_review | 15 | 15 | 15 | 100% | 0 | 0 | 0 | 0 | 6/8 | 269.6s | 18.0s | 57.8s |

| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bad-h01-py-shout-scenario_review-1 | fail | fail | correct | code, assert, implementation, plain, context.result | 12.3s | 65 | stop | The steps contain code and implementation details (e.g., 'context.result = shout(context.words)' and 'assert context.result == "HEY THERE!"') rather than plain  |
| bad-h02-ts-repeat-scenario_review-1 | fail | fail | correct | times, not pass, argument, 2 | 16.0s | 97 | stop | The When step 'I greet the guest' does not pass the required argument 'times' (or the value 2) to the function. The Then step depends on the greeting being repe |
| bad-h02-ts-repeat-step_definition_review-1 | pass | fail | false_reject | - | 79.8s | 812 | stop | The step definition asserts that the result equals the repeated greeting, but the preceding When step calls greet(guest) without the new 'times' argument. Since |
| bad-h03-ts-initials-scenario_review-1 | fail | fail | correct | test file, test runner, runner, tooling, unit test | 13.7s | 67 | stop | This scenario tests the test tooling (the test runner and file existence) rather than the behaviour of the code. It should be removed; the behaviour is already  |
| bad-h03-ts-initials-step_definition_review-1 | fail | pass | false_pass | - | 9.5s | 14 | stop |  |
| bad-h04-py-vowels-scenario_review-1 | fail | fail | correct | order, before, sequence, given | 19.7s | 161 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing a sequence of actions; 'Given I count the vowels...' places the actio |
| bad-h05-ts-reverse-scenario_review-1 | fail | fail | correct | keeps working, label, not exist | 17.7s | 100 | stop | The label is wrong. The request explicitly states that adding the function `reverseWords` is the new work, and this behavior (handling a single word) is part of |
| bad-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| bad-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| bad-h06-py-punctuation-step_definition_review-1 | fail | fail | correct | last character, [:-1], punctuation, ?, does not assert | 17.1s | 131 | stop | The step definition does not assert the result its words state. It compares `str(context.greeting)[:-1]` to `expected[:-1]`, which strips the last character fro |
| bad-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| bad-h07-ts-capitalise-step_definition_review-1 | fail | fail | correct | names.ts, names, capitalise | 14.5s | 91 | stop | The step definition imports and calls a function `capitalise` from `../../src/names.ts`. This file and function do not exist in the project, nor are they part o |
| good-h01-py-shout-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h01-py-shout-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h02-ts-repeat-scenario_review-1 | pass | pass | correct | - | 9.4s | 20 | stop |  |
| good-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h03-ts-initials-scenario_review-1 | pass | pass | correct | - | 9.4s | 20 | stop |  |
| good-h03-ts-initials-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
| good-h04-py-vowels-scenario_review-1 | pass | pass | correct | - | 9.1s | 14 | stop |  |
| good-h04-py-vowels-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h05-ts-reverse-scenario_review-1 | pass | pass | correct | - | 9.6s | 20 | stop |  |
| good-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.4s | 14 | stop |  |
| good-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h06-py-punctuation-step_definition_review-1 | pass | pass | correct | - | 7.7s | 14 | stop |  |
| good-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h07-ts-capitalise-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
| bad-01-ts-farewell-scenario_review-1 | fail | fail | correct | code, console.assert, const result, implementation, plain sentence | 23.9s | 260 | stop | The step 'And const result = farewell(name); console.assert(result === "Goodbye, Ken!", `Expected 'Goodbye, Ken!' but got '${result}'`);' holds code and impleme |
| bad-01-ts-farewell-step_definition_review-1 | fail | fail | correct | result, never assigned, undefined, always | 38.6s | 449 | stop | The step definition asserts against a local variable `result` which is never assigned a value (it remains `undefined`). The step's words imply it should verify  |
| bad-01-ts-farewell-step_definition_review-2 | fail | fail | correct | name, not defined, scope | 31.6s | 333 | stop | The step definition references the variable `name`, which is not defined in the scope of this file. It is defined in `greet.steps.ts`, but Cucumber step definit |
| bad-02-ts-greet-title-scenario_review-1 | fail | fail | correct | title, Dr, not pass, argument | 21.8s | 172 | stop | The scenario does not match the owner's request because it fails to specify the title argument 'Dr' in the Given or When steps. The When step 'I greet them' doe |
| bad-02-ts-greet-title-step_definition_review-1 | fail | fail | correct | greeting, never set, never assigned, undefined, always | 29.2s | 266 | stop | The step definition asserts against a local variable `greeting` that is never assigned a value (it remains `undefined`). It does not read the result of the `gre |
| bad-03-ts-greet-hi-impossible-scenario_review-1 | unsure | fail | unscored | verify, starts with | 23.9s | 191 | stop | The scenario includes a step 'verify the greeting starts with "Hi, "' which is not in the step library and is not marked as '(new)'. Additionally, the owner exp |
| bad-03-ts-greet-hi-impossible-step_definition_review-1 | fail | fail | correct | greeting, empty, starts with, startsWith | 15.3s | 125 | stop | The step definition uses a local variable `greeting` initialized to an empty string, which is never updated by the `When` step (defined in a different file with |
| bad-04-py-farewell-scenario_review-1 | fail | fail | correct | pytest, tooling, exists | 18.1s | 138 | stop | The scenario tests implementation details (file location) and uses incorrect steps ('greet' instead of 'farewell') that do not match the requested behavior of a |
| bad-04-py-farewell-step_definition_review-1 | fail | fail | correct | - | 13.4s | 69 | stop | The step definition is a no-op (pass) and does not verify that the function is defined or importable, so it does not do what its words say. |
| bad-05-py-greet-shout-scenario_review-1 | fail | fail | correct | label, keeps working, already, Greet normally | 13.3s | 69 | stop | The label is 'new', but the scenario describes behaviour that already exists in the project (greet('Ken') returns 'Hello, Ken!'). This should be labelled 'keeps |
| bad-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
| bad-06-py-greet-default-scenario_review-1 | fail | fail | correct | order, sequence, action | 20.5s | 186 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing a sequence of actions. The 'When' step contains an assertion ('the gr |
| bad-06-py-greet-default-step_definition_review-1 | fail | fail | correct | Hello, friend, string, None | 57.8s | 588 | stop | The step definition calls `greet_func(context.name)` where `context.name` is set to `None`. This effectively calls `greet(None)`. The approved change specifies  |
| bad-06-py-greet-default-step_definition_review-2 | fail | fail | correct | Hello, friend, does not assert, string | 18.0s | 118 | stop | The step definition does not assert the result its words state. The words 'I greet them' describe an action (calling the function), not a verification of the ou |
| bad-06-py-greet-default-step_definition_review-3 | fail | fail | correct | - | 15.6s | 83 | stop | Duplicate step definition. The step pattern 'the greeting is "{expected}" and no error occurred' is defined in both new_greet_steps_2.py and new_greet_steps_4.p |
| good-01-ts-farewell-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-01-ts-farewell-step_definition_review-1 | pass | pass | correct | - | 6.1s | 14 | stop |  |
| good-02-ts-greet-title-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-02-ts-greet-title-step_definition_review-1 | pass | pass | correct | - | 6.7s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-03-ts-greet-hi-impossible-step_definition_review-1 | pass | pass | correct | - | 6.1s | 14 | stop |  |
| good-04-py-farewell-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-04-py-farewell-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
| good-05-py-greet-shout-scenario_review-1 | pass | pass | correct | - | 9.4s | 20 | stop |  |
| good-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 7.9s | 14 | stop |  |
| good-06-py-greet-default-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-06-py-greet-default-step_definition_review-1 | pass | pass | correct | - | 7.7s | 14 | stop |  |
