# Diagnosis: run 2026-11-20T07-13-30-430Z-6uslbh (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Jobs 1 and 2 (header and input, submit button) passed. Job 3 (`63d72f79…`, "Implement alert functionality") got stuck.

The job asked for this: "when the submit button is clicked, it triggers a **window alert** displaying the current value of the text input field". The feature's earlier answer said the same: "Display the input value in an alert".

The scenarios the job approved (proposal 1) were:

- "Submit button triggers alert": `the file "src/Screen.tsx" contains "window.alert"`. This passed.
- "Alert shows the input value after clicking submit": open `src/Screen.tsx`, type "Hello World", click `button[type=submit]`, then `the element "#alert-message" has the text "Hello World"`.

The second check looks for an **element on the page** with id `alert-message`. But the request asks for a `window.alert` pop-up, which never puts anything on the page. The worker did what the request said. It put `window.alert(text)` in a form submit handler, and the unit test (a mocked `window.alert`) passed. The scenario still failed with "the page has no element matching "#alert-message"". It failed twice the same way, across a retry and a fresh retry. The locked-check send-back was skipped ("a menu job has no step code to rewrite"), the split was skipped (the planner gave no usable split), and the job went stuck (`task_locked_check_same_failure`). Then the feature paused.

The scenario reviewer caught a problem. It said the check needs a browser to "trigger a window alert". But the server set that objection aside because the check only uses open/type/click menu steps (`scenario_review_browser_objection_set_aside`). The red gate then relabelled the check from keeps_working to new, and the checks were frozen with the impossible Then step in them.

## Why

The fault is in the **scenarios** stage. Its root is a gap in the code, not just a bad model answer. The TypeScript check menu (`server/src/jobs/checkMenu.ts`, `TYPESCRIPT_MENU`, with step code in `server/check-menu/typescript/ken-menu.steps.ts`) can open a component, type, click, and check fields, elements and page text. It has **no step for checking a browser pop-up** (`window.alert` / `confirm` / `prompt`). So when a request asks for a pop-up alert, the scenario writer has no honest way to check it. In this run the model (qwen3.8:27b-q8_0) made up a stand-in: an `#alert-message` element that the request never asked for. Nothing in the code spots that the check and the request disagree. The worker, sensibly, built the pop-up the request asked for.

Strictly speaking, the worker could have also added a hidden `#alert-message` element to pass the check. It did search for "alert-message" and "window.alert" in the step code, but it never did that. That is a model choice, but it is a symptom: the check was asking for something different from the request. The real fault is that the menu cannot say "an alert popped up with this text".

A smaller, separate problem: plan acceptance added the text `window.alert` to the task's file list (`plan_files_added: window.alert added to task 1`, in `server/src/jobs/planAccept.ts`). That is not a file path. It did not cause this failure.

## Proposed fix

A code fix, in two parts:

1. **Add a pop-up check step to the TypeScript menu.** Add a Then entry to `TYPESCRIPT_MENU` such as `an alert popped up with the text {string}` (and `no alert popped up`). In `ken-menu.steps.ts`, when `registerSimulatedPage` / `openComponent` / `openPage` set up the simulated page, replace `window.alert` (and `confirm`/`prompt`) with a recorder. The recorder keeps every message shown during the scenario, and the list is cleared at the start of each scenario. The new Then step asserts that one of the recorded messages equals the given text, spaces collapsed. Its meaning text says it checks a browser pop-up (`window.alert`), not an element on the page. The scenario writer reads the menu, so it will pick this step without any prompt change. A pop-up check also works with the existing type/click steps, so the browser-objection set-aside stays correct.
2. **Clean the plan's file list.** In `planAccept.ts`, do not add entries to a task's `files` unless they look like a project path (no `window.`-style identifiers, nothing without a file extension or folder that is not in the tree), so `window.alert` is not recorded as a file.

Tests: a menu test with a component that calls `window.alert(value)` on submit. "an alert popped up with the text "Hello World"" passes, and a wrong text fails with a message that lists the recorded alerts. A plan-accept test checks that `window.alert` in the goal text is not added to `files`.
