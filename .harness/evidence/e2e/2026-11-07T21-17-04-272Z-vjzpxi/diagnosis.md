# Diagnosis: e2e-front-end-screen run (job 72660f04)

## Where it went wrong

The run got through questions, scenario review, step definitions (4th attempt), red gate,
plan and the red stage of task 1. In the green stage the worker wrote a correct `index.html`
(header with title, `<label for="input-field">` plus a sibling `<input type="text" id="input-field">`,
submit button, stylesheet link, `<script src="src/app.ts">`). The unit test passed, but the
frozen scenario check failed on two steps:

- "the text contains a <label> element associated with a <input> of type text"
  (step file line 53, assertion at line 77)
- "the <header>, the labelled text input, and the submit button are all direct or nested
  children of <body> …" (step file line 144, assertion at line 167)

The task was split into two smaller tasks that edit the same file against the same checks; the
worker then spent its turns on searches, a dry run and a refused `ls`, ran out of its 12 turns,
and the job stopped at 21:37:20 waiting on a task question for the owner. The runner does not
answer task questions, so the run failed. The owner's real server stayed idle the whole run;
this is not a busy-server stall.

## Why

The cause is the model's answer, not the server code: the step definitions written by the
step-definition model (and passed by the step-definition reviewer) check the HTML with regexes
that accept only one exact layout, and reject valid, ordinary HTML:

1. The `for`-link check is
   `for="X" … <input[^>]*id="X"[^>]*type="text"` — it requires `id` to come *before* `type`
   on the input. The worker wrote `type="text" id="input-field"`, which is equally valid HTML,
   so the check fails.
2. The "usable without JavaScript" check requires the input to be *nested inside* the label
   (`<label>…<input type="text">…</label>`). A label linked with `for`/`id` to a sibling input,
   the most common way to write it, is rejected.

The only page that passes both is one with the text input nested inside the label. Nothing in
the request, the scenario wording or the failure message says that, so the worker had no way to
know; it read the scenario file and the first part of the step file, but never found the
nesting rule. Once the checks were frozen, the worker could not change them, so the job could
only finish by luck. The step-definition reviewer's prompt has no rule against checks that
reject valid alternatives, so it passed them three times.

Contributing, not the root cause: the task split produced two tasks with the same file and the
same frozen checks, so it could not help; and the worker wasted turns on unproductive searches.

## Proposed fix

A prompt/rule change, in two places in `server/src`:

1. Step-definition writer prompt (`jobs/stepDefinitions.ts`, the "You write step definitions…"
   system prompt): add a rule that a Then step checking file text or markup must accept every
   ordinary way of writing what the step's words say — for example any attribute order, and for
   a "label associated with an input" both a label wrapping the input and a label whose `for`
   matches the input's `id` — and must not demand a layout the step's words do not name.
   Prefer parsing (attribute lookups) over one long regex for markup.
2. Step-definition review prompt (`jobs/jobs.ts`, the "You review the step definitions…"
   system prompt, and `STEP_DEFINITION_REVIEW_EXAMPLES`): add a fail reason (5) "a Then step
   rejects a correct result its words allow (for example it depends on attribute order or
   accepts only one of several ordinary forms)", with a short example built from this case.

Add a focused test in `http/jobsStepDefinitionReview.test.ts` asserting that the review prompt
contains the new rule. No change to how task questions or the runner work is proposed.
