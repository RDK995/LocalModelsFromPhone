# M51-T16: why third-run step-definition replies were rejected

Research only. No source, test, config or fixture file was changed. Code is cited at HEAD (a77b41c). `git diff --stat 6b36c3f HEAD -- server/` is empty, so every server line cited here is the same at 6b36c3f, the commit the server ran for run 3.

Labels: **OBSERVED** means shown by code, a record or the repro. **INFERRED** means my reading, not demonstrated.

## Short answer

- **(a) "The step ... is already defined" (02, 04, 05, 06).** The M51d fix was running, and it did run on every one of these replies. The replies were still rejected because the jobs' approved scenarios contained **no new step at all**. Every step in those features was already in the library. So the model had nothing new to define. Its reply could only redefine library steps. M51d strips those redefinitions, which leaves an empty reply, and an empty reply is still rejected as a whole (M51a rule, `stepDefinitions.ts:100-106`). M51d's matching was not the problem: each named step matches the library pattern exactly.
- **(b) "The file ... already exists" (02 attempt 2, 05 attempt 3).** In both cases the model tried to rewrite the project's own library step file, which came with the fixture. No earlier attempt created it. The M51a cleanup between attempts worked as intended.
- **Classification.** (a) is a harness defect. The pipeline accepts a proposal with zero new steps and then asks for at least one new-step file that no correct reply can supply. (b) is the model's own output going against a clear instruction. In both cases, though, the model was reacting to a failure inside a library step that no new file could fix.

## Question (a): why "already defined" still happened after M51d

### (a1) Was the M51d code in the running server?

- `git merge-base --is-ancestor d1832c2 6b36c3f` exits 0, so d1832c2 is an ancestor of the commit the server ran. **OBSERVED**
- `.harness/evidence/M51/run3/readiness.log:3` reads "OK commit: HEAD 6b36c3fcd4c8b171c801e7d9cb2deb5cd3a831b5 descends from 5f73b8d". Line 4 reads "OK started-after-head: process start 1791797639 > HEAD commit time 1791797626". **OBSERVED**
- The run-3 records contain the M51d event `step_definitions_redefinitions_removed`, which only M51d code writes (`jobs.ts:981-984`):
  - `05-py-greet-shout.json` `.events[]` has "attempt 2: removed \"the greeting is \"{expected}\"\" (already defined in features/steps/greet_steps.py)".
  - `06-py-greet-default.json` `.events[]` has "attempt 3: removed \"I greet them\" (already defined in features/steps/greet_steps.py)".
  - So the M51d strip ran live. **OBSERVED**

### (a2) Which code path produced the message, and does the M51d strip run before it?

- The text "is already defined in" appears only once in the server, at `server/src/jobs/stepDefinitions.ts:103`. It sits inside `validateStepFiles`, called from `jobs.ts:959`. **OBSERVED**
- The order inside `validateStepFiles` is:
  1. path checks, `stepDefinitions.ts:65-87` (this includes the "already exists" check at :83-85);
  2. the M51d strip, `removeLibraryRedefinitions` for each file, `:88-99`;
  3. only then, `:100-106`: `if (removed.length > 0 && kept.length === 0)`, return the "already defined" error.
- So the "already defined" message can **only** be produced after the M51d strip has run. It means the strip removed at least one redefinition and no file had any step definition left (`extractStepPatterns(out.content).length > 0` at `:98`). The code comment at :101 says this was intended: "M51a: a reply that defines nothing but library steps is still rejected as a whole." **OBSERVED**
- The library passed in is built once per job from the files present before attempt 1 (`jobs.ts:936-937`, `readStepLibraryFiles`, `stepDefinitions.ts:206-213`). **OBSERVED**

### (a3) Were the redefined steps really library steps, and does M51d's matching cover them?

**They were library steps, and the matching covers them.** Every pattern named in the rejections is, character for character, a pattern in the fixture's library file at the job's base commit:

| Job | Library file (base commit) | Patterns named in the rejection |
|---|---|---|
| 02 | m51-ts `features/steps/greet.steps.ts` @41adcdb | `I greet them`, `the greeting is {string}`, `the name {string}` |
| 04 | m51-py `features/steps/greet_steps.py` @c187837 | `I greet them`, `the greeting is "{expected}"` |
| 05 | same | `the greeting is "{expected}"` |
| 06 | same | `I greet them`, `the greeting is "{expected}"` |

(The library files were read with `git -C ~/Projects/ken-code/<proj> show <base>:<path>`; copies are in `repro/T16/fixtures/`.) None of the rejections involve a step from the job's own or an earlier generated file, a project step outside the library, or a different text form. **OBSERVED**

**The real cause is that the approved scenarios of all four jobs had zero new steps.**

- In each record, every entry of `.approved_scenarios.plain_text.steps[]` has `"new": false`, and `.approved_scenarios.proposal.scenarios[*].{given,when,then}` contains no `new_step`. **OBSERVED** (repro section A)
  - 02: 0 of 11 new. 04: 0 of 6. 05: 0 of 18. 06: 0 of 6.
  - The same thing happened in the rerun (02 and 03: 0 of 9 new) and in the first run (01, 04, 05).
- The prompt therefore marked every step "[already defined - do not define again]" and none "[new]" (`stepDefinitions.ts:376-383`). **OBSERVED** (repro A builds the real request from each record)
- The reply schema still requires `minItems: 1` file (`stepDefinitions.ts:34`). **OBSERVED**
- So the only replies that pass `validateStepFiles` are:
  - a file with no step definitions in it (accepted; repro D shows it), or
  - a file that invents a step the feature never uses.
  
  Neither makes the red gate pass. **INFERRED** for the red-gate outcome, which I did not run. It is consistent with 02 attempt 1 (below).
- Nothing in the proposal stage requires a new step:
  - `validateProposal` (`scenarios.ts:154-178`) accepts an all-library proposal. Repro E re-validates 04's approved proposal.
  - The proposal prompt asks for library reuse first: "only when none fits, give a step as new_step" (`jobs.ts:1867`). **OBSERVED**
- The features also misuse the library steps. For example, 02 and 04 use the library **Then** assertion `the greeting is ...` as a **Given**. 02 attempt 1 shows the result:
  - It was accepted by validation and reached the red gate.
  - It failed inside the library step: `.events[]` "attempt 1: failed - given_when_error: Step \"the greeting is \"greet\"\" failed before any Then step: Expected values to be strictly equal: '' !== 'greet'".
  - No new step file can fix a failure inside an unchanged library step. **OBSERVED** (record) / **INFERRED** (that nothing could fix it)

**Replay.** The model's step-definition replies are **not saved anywhere**:

- `model_calls[]` keeps only `outcome` and `detail` (`jobs.ts:965-972`).
- The worktrees now hold only the library file and the feature (`git status --short` in each of the four worktrees shows only `?? features/job-<id>.feature`).

So I could not replay a recorded reply byte for byte. Instead, the repro rebuilds the smallest reply that each recorded error proves was sent: the patterns named, copied from the library, in the order named. It feeds that through the server's own `validateStepFiles`, `readStepLibraryFiles` and `stepFilesOnDisk`. For five rejections the result equals the recorded `detail` **verbatim**:

- 02 `model_calls[4]`
- 04 `model_calls[4]` and `model_calls[6]`
- 05 `model_calls[2]`
- 06 `model_calls[4]`

Repro C shows the same strip keeps a genuinely new step when one is present. That is what happened live in 05 attempt 2 and 06 attempt 3. **OBSERVED** (for the reconstructed replies; the real replies may also have held text that is not a step definition, such as imports or helpers, which the strip leaves in place)

**What the prompt told the model** (from the prompt-building code; the prompt itself is not saved):

- System message, `stepDefinitions.ts:406-407`: "Write definitions for the NEW steps only, in NEW files under features/steps/ (never change existing files, never write outside features/steps/)."
- User message, `:381-387`: every step line prefixed "[already defined - do not define again]".
- Retry, `:399`: "Your previous attempt was rejected. What went wrong: The step ... is already defined ... Do not define it again; your feature steps can use it as it is. Fix it and answer again."

The model broke "do not define again". But no reply that obeys all the instructions can both pass validation and give the red gate something that fails on a Then assertion.

**Verdict (a): server/harness defect.** The proposal stage lets a zero-new-step feature through (`scenarios.ts:154-178`), and the step-definition stage then cannot be satisfied (`stepDefinitions.ts:34`, `:100-106`, the prompt at `:406`). M51d works as designed. It removes redefinitions, but it cannot create the new steps the feature lacks. **OBSERVED** for the mechanism / **INFERRED** for "no valid reply exists".

## Question (b): why "The file ... already exists"

- **Which file.**
  - 02 attempt 2, `model_calls[3].detail`: "The file \"features/steps/greet.steps.ts\" already exists. Only new step-definition files may be written; do not rewrite existing ones."
  - 05 attempt 3, `model_calls[4].detail`: the same text for `features/steps/greet_steps.py`.
  - **OBSERVED**
- **Who created it.** The fixture. It is the only file under `features/steps/` in m51-ts at 41adcdb and in m51-py at c187837 (`git ls-tree -r --name-only HEAD features` in each project). Repro D shows `preJob` equals exactly that one file. No earlier attempt of the job created it. **OBSERVED**
- **Code path.**
  - `jobs.ts:936` computes `preJob` once, before attempt 1.
  - `stepDefinitions.ts:83-85` (`if (preJob.has(path))`) rejects the whole reply. This happens before the M51d strip, so the strip never runs on such a reply.
  - Repro D reproduces both recorded texts verbatim. **OBSERVED**
- **M51a cleanup between attempts.**
  - `jobs.ts:944` calls `removeStepFilesExcept(worktree, preJob)` before every attempt after the first (`stepDefinitions.ts:232-234`).
  - Live, the four worktrees now hold only the library file under `features/steps/`. For example, 06's attempt-3 file `job_a4d4198c_..._steps.py` is gone. Their `git status` shows the library file unmodified.
  - So the cleanup worked. It is not the cause, and it could not be, because the refused path is a pre-job file, not a leftover. **OBSERVED**
- **What the model was told.**
  - System, `stepDefinitions.ts:406-407`: "never change existing files".
  - Pattern block, `:394`: "--- features/steps/greet.steps.ts ... do not change this file".
  - The retry feedback before each of these attempts pointed at a library step:
    - 02 attempt 1 failed with `given_when_error` inside the library step `the greeting is "greet"` (`.events[]`, quoted above).
    - 05 attempt 2 failed with dry-run "Step \"the name \"Ken\"\" is undefined or pending" and "Step \"I greet them\" is undefined or pending". Those are library steps that should have loaded (why is task M51-T17).
  - Rewriting the file that defines those steps is a plausible reaction to that feedback. **INFERRED** (the reply text is not recorded).

**Verdict (b): the model's own output went against a clear instruction. The trigger is harness-side.** The feedback it got blamed a library step (02: a misused library Then; 05: library steps reported undefined, see T17), and the zero-new-step feature left it nothing else to change.

## Candidate fixes

| # | Change | Removes | Effort | Confidence |
|---|---|---|---|---|
| F1 | Reject a scenario proposal that has no `new_step`: `validateProposal` (`scenarios.ts:154`) returns invalid, the proposal schema/prompt (`jobs.ts:~1867`) says "at least one new step that checks the new behaviour", and the retry message names the reason. | All six "already defined" rejections in run 3 (02 a3, 04 a1/a3, 05 a1, 06 a1). Indirectly 02 a2 and 05 a3 too, because those features gave the model nothing legitimate to write. Also the zero-new features in the rerun (02, 03) and first run. | S | High that these rejections go away. Medium that jobs then get further: it may raise proposal-invalid stops, which are already 01's failure (T18). |
| F2 | Belt and braces in the step-definition stage: if no approved step is `[new]`, do not call the model. Stop at once with the stuck reason "the approved scenarios add no new step, so there is nothing to check the change with" (or send the job back to proposal). | Wastes zero model calls on an unsatisfiable request. Gives an honest stuck reason instead of three "already defined" lines. | S | High |
| F3 | Reject a library phrase used out of its role (a library Then assertion phrase used as Given/When) in `validateProposal`, or at least tell the proposal prompt which library phrases are assertions. | 02 attempt 1's `given_when_error`, and the library-file-blaming feedback that preceded the 02 a2 rewrite attempt. Likely also 04's "Given the greeting is ..." misuse. | S-M | Medium |
| F4 | Save each step-definition reply (clipped, e.g. 4000 chars) on its `model_calls[]` entry or a `step_definitions_rejected` event. | No failure directly. It closes the evidence gap: this task had to reconstruct replies instead of replaying them. | S | High |
| F5 | When a reply names a pre-job file, say so in the rejection: "features/steps/greet_steps.py is the project's step library and cannot be changed; put new steps in a new file such as features/steps/job_<id>_steps.py". Suggest that file name in the prompt too. | Makes 02 a2 / 05 a3 less likely to repeat. Does not fix the cause (F1/F3, and T17 for 05). | S | Low-medium |

The fixes are independent. F1 plus F2 is the smallest pair that removes the "already defined" loop. F3 and T17's findings address the feedback that drove the library-file rewrites.

## Reproduction commands

Each exits 0. The full output is in `.harness/research/M51-run3/repro/T16/worker.log`.

- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T16/replay.ts` exits 0 and prints "ALL CLAIMS HOLD" (sections A-E above). It is read-only: it reads the run-3 records and the fixture copies in `repro/T16/fixtures/`, and calls `stepDefinitionsRequest`, `validateStepFiles`, `removeLibraryRedefinitions`, `readStepLibraryFiles`, `stepFilesOnDisk` and `validateProposal`.
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts src/jobs/scenarios.test.ts` exits 0 (35 pass, 0 fail).
- Read-only git checks:
  - `git merge-base --is-ancestor d1832c2 6b36c3f` exits 0.
  - `git diff --stat 6b36c3f HEAD -- server/` prints nothing.
  - `git -C ~/Projects/ken-code/m51-ts ls-tree -r --name-only 41adcdb features` and the same for m51-py at c187837 each list one step file.
