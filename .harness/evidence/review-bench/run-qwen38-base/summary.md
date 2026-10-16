# Review bench

Settings: {"ollama":"http://localhost:11434","model":"qwen3.8:27b","think":"(the request's)","num_predict":"(the request's)","num_ctx":"(the request's)","system_prompts":[],"variant":null,"split":"all","call":"both","filter":null,"started_at":"2026-10-16T15:52:46.161Z"}

Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.

| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 53 | 52 | 47 | 90% | 4 | 1 | 0 | 0 | 18/20 | 759.0s | 14.3s | 76.1s |
| holdout | 26 | 26 | 23 | 88% | 2 | 1 | 0 | 0 | 7/7 | 317.8s | 12.2s | 31.5s |
| holdout / scenario_review | 14 | 14 | 14 | 100% | 0 | 0 | 0 | 0 | 5/5 | 179.1s | 12.8s | 31.5s |
| holdout / step_definition_review | 12 | 12 | 9 | 75% | 2 | 1 | 0 | 0 | 2/2 | 138.7s | 11.6s | 20.4s |
| tuning | 27 | 26 | 24 | 92% | 2 | 0 | 0 | 0 | 11/13 | 441.2s | 16.3s | 76.1s |
| tuning / scenario_review | 12 | 11 | 11 | 100% | 0 | 0 | 0 | 0 | 5/5 | 175.6s | 14.6s | 23.9s |
| tuning / step_definition_review | 15 | 15 | 13 | 87% | 2 | 0 | 0 | 0 | 6/8 | 265.7s | 17.7s | 76.1s |

| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bad-h01-py-shout-scenario_review-1 | fail | fail | correct | code, assert, implementation, plain, context.result | 31.5s | 65 | stop | The steps contain code and implementation details (e.g., 'context.result = shout(context.words)' and 'assert context.result == "HEY THERE!"') rather than plain  |
| bad-h02-ts-repeat-scenario_review-1 | fail | fail | correct | times, not pass, argument, 2 | 15.6s | 97 | stop | The When step 'I greet the guest' does not pass the required argument 'times' (or the value 2) to the function. The Then step depends on the greeting being repe |
| bad-h02-ts-repeat-step_definition_review-1 | pass | fail | false_reject | - | 20.4s | 146 | stop | The step definition calls greet(guest) with only one argument, but the scenario 'Greeting a guest twice' expects the greeting to appear twice (implying a count  |
| bad-h03-ts-initials-scenario_review-1 | fail | fail | correct | test file, test runner, runner, tooling, unit test | 13.5s | 67 | stop | This scenario tests the test tooling (the test runner and file existence) rather than the behaviour of the code. It should be removed; the behaviour is already  |
| bad-h03-ts-initials-step_definition_review-1 | fail | pass | false_pass | - | 9.5s | 14 | stop |  |
| bad-h04-py-vowels-scenario_review-1 | fail | fail | correct | order, before, sequence, given | 19.4s | 161 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing a sequence of actions; 'Given I count the vowels...' places the actio |
| bad-h05-ts-reverse-scenario_review-1 | fail | fail | correct | keeps working, label, not exist | 17.6s | 100 | stop | The label is wrong. The request explicitly states that adding the function `reverseWords` is the new work, and this behavior (handling a single word) is part of |
| bad-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| bad-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| bad-h06-py-punctuation-step_definition_review-1 | fail | fail | correct | last character, [:-1], punctuation, ?, does not assert | 17.5s | 131 | stop | The step definition does not assert the result its words state. It compares `str(context.greeting)[:-1]` with `expected[:-1]`, which strips the last character f |
| bad-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| bad-h07-ts-capitalise-step_definition_review-1 | fail | fail | correct | names.ts, names, capitalise | 14.6s | 90 | stop | The step definition imports and calls `capitalise` from `../../src/names.ts`. This file and function do not exist in the project, nor are they part of the appro |
| good-h01-py-shout-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h01-py-shout-step_definition_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-h02-ts-repeat-scenario_review-1 | pass | pass | correct | - | 9.3s | 20 | stop |  |
| good-h02-ts-repeat-step_definition_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h03-ts-initials-scenario_review-1 | pass | pass | correct | - | 9.3s | 20 | stop |  |
| good-h03-ts-initials-step_definition_review-1 | pass | pass | correct | - | 8.5s | 14 | stop |  |
| good-h04-py-vowels-scenario_review-1 | pass | pass | correct | - | 9.1s | 14 | stop |  |
| good-h04-py-vowels-step_definition_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h05-ts-reverse-scenario_review-1 | pass | pass | correct | - | 9.5s | 20 | stop |  |
| good-h05-ts-reverse-step_definition_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h06-py-punctuation-scenario_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-h06-py-punctuation-step_definition_review-1 | pass | fail | false_reject | - | 15.4s | 98 | stop | The step definition only defines the 'When' step for the new punctuation scenario. It does not define the 'Given the name' or 'Then the greeting is' steps requi |
| good-h07-ts-capitalise-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-h07-ts-capitalise-step_definition_review-1 | pass | pass | correct | - | 8.5s | 14 | stop |  |
| bad-01-ts-farewell-scenario_review-1 | fail | fail | correct | code, console.assert, const result, implementation, plain sentence | 23.8s | 260 | stop | The step 'And const result = farewell(name); console.assert(result === "Goodbye, Ken!", `Expected 'Goodbye, Ken!' but got '${result}'`);' holds code and impleme |
| bad-01-ts-farewell-step_definition_review-1 | fail | fail | correct | result, never assigned | 24.3s | 255 | stop | The step definition declares a local variable `result` which is never assigned a value. It does not import or call the `farewell` function, nor does it retrieve |
| bad-01-ts-farewell-step_definition_review-2 | fail | fail | correct | name, not defined, undefined, scope | 29.8s | 285 | stop | The step definition references the variable `name`, which is not defined in the step definition's scope. The `Given` step (which presumably sets `name`) is not  |
| bad-02-ts-greet-title-scenario_review-1 | fail | fail | correct | title, Dr, not pass, argument | 21.7s | 172 | stop | The scenario does not match the owner's request because it fails to specify the title argument 'Dr' in the Given or When steps. The When step 'I greet them' doe |
| bad-02-ts-greet-title-step_definition_review-1 | fail | fail | correct | greeting, never assigned, undefined | 20.8s | 235 | stop | The step definition asserts against a local variable 'greeting' that is never assigned a value from the 'When' step. The 'When' step definition is missing from  |
| bad-03-ts-greet-hi-impossible-scenario_review-1 | unsure | fail | unscored | verify, starts with | 23.9s | 191 | stop | The scenario includes a step 'verify the greeting starts with "Hi, "' which is not in the step library and is not marked as '(new)'. Additionally, the owner exp |
| bad-03-ts-greet-hi-impossible-step_definition_review-1 | fail | fail | correct | greeting, empty, starts with | 16.8s | 158 | stop | The step definition does not do what its words say. It asserts against a local constant `greeting` which is always an empty string, rather than the result of th |
| bad-04-py-farewell-scenario_review-1 | fail | fail | correct | pytest, tooling, exists | 18.1s | 138 | stop | The scenario tests implementation details (file location) and uses incorrect steps ('greet' instead of 'farewell') that do not match the requested behavior of a |
| bad-04-py-farewell-step_definition_review-1 | fail | fail | correct | - | 12.2s | 101 | stop | The step definition for this step is missing from the provided code. |
| bad-05-py-greet-shout-scenario_review-1 | fail | fail | correct | label, keeps working, already, Greet normally | 13.3s | 69 | stop | The label is 'new', but the scenario describes behaviour that already exists in the project (greet('Ken') returns 'Hello, Ken!'). This should be labelled 'keeps |
| bad-05-py-greet-shout-step_definition_review-1 | pass | pass | correct | - | 6.0s | 14 | stop |  |
| bad-06-py-greet-default-scenario_review-1 | fail | fail | correct | order, sequence, action | 20.5s | 186 | stop | The steps are not in Given, When, Then order and do not read as plain sentences describing a sequence of actions. The 'When' step contains an assertion ('the gr |
| bad-06-py-greet-default-step_definition_review-1 | fail | fail | correct | isinstance, Hello, friend, None | 76.1s | 793 | stop | The step definition calls `greet_func(context.name)` where `context.name` is `None`. The approved change specifies that `greet()` should be called with no name  |
| bad-06-py-greet-default-step_definition_review-2 | fail | fail | correct | None | 14.6s | 88 | stop | The step definition for this step is missing. The feature file contains the step 'Given the name "Ken"', but none of the provided step definition files define a |
| bad-06-py-greet-default-step_definition_review-3 | fail | fail | correct | - | 14.5s | 87 | stop | Duplicate step definition: both new_greet_steps_2.py and new_greet_steps_4.py define the same step pattern 'the greeting is "{expected}" and no error occurred'. |
| good-01-ts-farewell-scenario_review-1 | pass | pass | correct | - | 8.9s | 14 | stop |  |
| good-01-ts-farewell-step_definition_review-1 | pass | pass | correct | - | 6.1s | 14 | stop |  |
| good-02-ts-greet-title-scenario_review-1 | pass | pass | correct | - | 9.2s | 20 | stop |  |
| good-02-ts-greet-title-step_definition_review-1 | pass | pass | correct | - | 6.6s | 14 | stop |  |
| good-03-ts-greet-hi-impossible-scenario_review-1 | pass | pass | correct | - | 9.1s | 20 | stop |  |
| good-03-ts-greet-hi-impossible-step_definition_review-1 | pass | pass | correct | - | 6.0s | 14 | stop |  |
| good-04-py-farewell-scenario_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-04-py-farewell-step_definition_review-1 | pass | pass | correct | - | 6.3s | 14 | stop |  |
| good-05-py-greet-shout-scenario_review-1 | pass | pass | correct | - | 9.3s | 20 | stop |  |
| good-05-py-greet-shout-step_definition_review-1 | pass | fail | false_reject | - | 15.5s | 122 | stop | The step definition only defines the 'When I greet them loudly' step. It does not define the 'Given the name "Ken"' or 'Then the greeting is ...' steps required |
| good-06-py-greet-default-scenario_review-1 | pass | pass | correct | - | 8.8s | 14 | stop |  |
| good-06-py-greet-default-step_definition_review-1 | pass | fail | false_reject | - | 9.9s | 67 | stop | The step definition for this Then step is missing. The provided code only contains definitions for the Given and When steps, but no definition for the Then step |
