# Diagnosis: run 2026-11-12T17-49-02-346Z-kx2of4 (e2e-word-count)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

Job 1 ("Implement word counting logic") got stuck while its scenarios were being written, before any code was built. It never got past the scenario review:

1. Proposal 1 (coder model) was valid: each scenario was `Given the project folder has a package.json` / `When I call the function "countWords" ...` / `Then the result is "..."`, plus the put-in feature check of the same shape.
2. Scenario review 1 (reviewer model) failed all three scenarios with the same reason: the Given step `the project folder has a package.json` checks the project setup, not word counting.
3. The rewrite tried to get rid of that Given by putting a When step (`I look at the project files`) in the Given group. The check menu refused it: moving the step to When would leave the Given group empty, so the reply was rejected (FR172 (4) refusal in `checkMenuProposal`, `server/src/jobs/checkMenu.ts:750-760`).
4. Retry gave the original proposal back, review 2 failed it word for word as before, and the next three rewrites again put a When or Then step (`I look at the project files`, `the file {string} exists`) under Given. After 3 rejected replies the job was marked stuck ("The model gave no usable scenario proposal in 3 attempts") and the feature paused.

## Why

The code fix that should have stopped this loop was in place but did not fire.

FR217 (1) (`unanswerableObjections`, `server/src/jobs/jobs.ts:410`, called at `jobs.ts:5123`) exists to set aside exactly this objection: on a menu job whose menu has only one Given phrase, an objection that blames that Given is set aside, and an objection against a put-in feature check is set aside too. Both review verdicts here are that case. But there is no `scenario_review_unanswerable_objection_set_aside` event in the job, so nothing was set aside.

The reason is the scenario names. The text shown to the reviewer writes each scenario as `Scenario: <name> (new)` (the label comes right after the name, not in quotes). The reviewer copied that whole line as the name, so every reason came back named for example `"countWords function handles a single word with no spaces (new)"`. `unanswerableObjections` looks names up exactly (`featureCheckNames.has(r.scenario)` and `proposal.scenarios.find((s) => s.name === r.scenario)`), so no reason matched any scenario or feature check, and every objection was passed on to the rewrite as if it could be answered. The same exact-name lookup is used by the browser set-aside (FR172 (5)), the untestable removal (FR139) and the feature-check send-back (FR130), so all of them miss when the reviewer adds the label.

The coder model then could not answer the objection: the menu has only one Given phrase, so the only way to "remove" it is to put a When or Then step under Given, which the menu refuses. That part is the model's answer, but it is a dead end the code had already decided to set aside; the fault is the code's name matching, not the model.

## Proposed fix

Code fix (deterministic), in `server/src/jobs/jobs.ts`:

1. Match the reviewer's scenario names to the real ones in code, once, as soon as the verdict is read (in `reviewScenarios`, before any set-aside, removal or send-back logic). For each reason: if its `scenario` is not an exact name, strip a trailing label `(new)` or `(keeps working)` (any case, with or without surrounding spaces), strip surrounding quotes and a leading `Scenario:`, collapse whitespace, then compare case-insensitively with the proposal's scenario names (feature checks included). If exactly one matches, rewrite `scenario` to that real name. Leave the name alone when nothing or more than one matches.
2. Test: replay this run's real review reply (the three reasons ending in `(new)`) against this proposal in the style of `scenarioReviewUnanswerableObjection.test.ts`. Expect the `scenario_review_unanswerable_objection_set_aside` event, all three objections set aside, and the proposal going on to the owner instead of being sent back. Also unit-test the name matching: exact name unchanged, `name (new)` and `name (keeps working)` mapped, an unknown name unchanged.

Optional second guard (also code): when a rewrite's only Given step is a When or Then menu step and the menu has only one Given phrase, the refusal text could say so plainly, but the main fix above removes the loop at its source and is enough on its own. No prompt change is proposed.
