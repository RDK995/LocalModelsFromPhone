TASK M63zzzzw-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: an HTTP-level replay test driving the real job routes with a scripted fake Ollama and fixtures copied word for word from a run record)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzw-rules.txt first and follow it exactly.

Goal:
A new test file proves, through the real server routes (createServer + scripted fake Ollama, scenario review on, TypeScript menu job), that run 2026-11-12T17-49-02-346Z-kx2of4's real first proposal and real first scenario review reply (each reason's scenario name ending in " (new)") is now set aside by FR217 (1) using the real names. This is the proof for milestone criterion M63zzzzw-AC2. The code change (FR219 (1), `matchReviewScenarioNames` in server/src/jobs/jobs.ts, called right after the review verdict is read) is ALREADY committed; this task only adds a test. If the test cannot pass without a production code change, do not change production code: return FAIL/BLOCKED describing exactly what the server does instead (events seen, state).

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4467-4500 (FR219, especially (3)) and 6282-6287 (AC218).
- Milestone .harness/milestones.md section `## M63zzzzw`, criterion M63zzzzw-AC2 (read it; it is the spec).

Source data (copy word for word, do not paraphrase):
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T17-49-02-346Z-kx2of4/jobs/1943081d-184a-4176-9378-f0468e547e45.json — the job record. Its `model_calls` (and/or `proposals`, `events`) hold the first scenario proposal reply and the first scenario review reply (gemma4:31b; three reasons, each "scenario" ending in " (new)", reason "The Given step 'the project folder has a package.json' is a test of the project structure/tooling rather than the behaviour of the word count function."). Also read its `feature_checks` / `feature_check_steps` / `feature` to reproduce the put-in feature check, the way the existing style test does. Use the raw reply strings exactly as recorded (a JSON string constant, like REAL_VERDICT in the style test).

What to write: new file server/src/http/scenarioReviewLabelledNames.test.ts, in the style of server/src/http/scenarioReviewUnanswerableObjection.test.ts (copy its setup: temp dir, fake Ollama via scripts/fake-ollama startFakeOllama with scripted replies, FeatureStore/createProject, TYPESCRIPT_MENU; reuse its way of making a feature job with a put-in feature check and of reading events / requests). Cases:
(a) The run's first proposal + the run's first review reply word for word (labelled names) -> exactly one scenario review request to the review model; exactly one `scenario_review_unanswerable_objection_set_aside` event whose detail names all three scenarios by their real names and contains no "(new)"; no `proposal_rejected` event; no send-back (no review_objection on the proposal / no second proposal request, matching how the style test asserts "not sent back"); the review counted as passed and the proposal offered to the owner (job waiting for the owner, as the style test asserts).
(b) The same reply with each scenario name exact (the " (new)" removed) -> the same outcome.
(c) A labelled reason that FR217 (1) would NOT set aside — e.g. scenario "<real name> (new)" with a reason quoting one of that scenario's When steps — is still sent back, and the send-back text (whatever the style test inspects for a sent-back objection: the next proposal request's prompt or the review_objection) carries the real name, not "<real name> (new)".
If the run's proposal reply needs a small, assertion-free adaptation to work with the scripted path (e.g. the feature check job index), keep it minimal and list it in your return.

Red -> Green: write the tests; they should pass on the current code. To show they test the fix, temporarily confirm case (a) fails if the call to matchReviewScenarioNames is disabled (for example by running the test against `git stash`-free means: copy the line out, re-run, put it back exactly — and confirm `git diff server/src/jobs/jobs.ts` is empty afterwards), and report that observation. If you cannot do that safely, skip it and say so.

Relevant Files:
- server/src/http/scenarioReviewUnanswerableObjection.test.ts (style and setup; do not edit)
- server/src/jobs/jobs.ts (read only; matchReviewScenarioNames ~408, review handling ~5130)
- server/scripts/fake-ollama.ts (read only)

Files Allowed To Change:
- server/src/http/scenarioReviewLabelledNames.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not weaken tests. No production code change.
- Another worker may at the same time make a one-line change in server/src/jobs/jobs.ts (matchReviewScenarioNames de-duplicating realNames) and add a test in server/src/jobs/reviewScenarioNames.test.ts. Do not touch those files except the temporary disable/restore described above; if you do that, do it only after re-reading the file so you do not revert the other worker's line. If unsure, skip the disable check.

Tests:
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/scenarioReviewLabelledNames.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts
- cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, pass/fail counts)
- Test result (PASS/FAIL)
- Unresolved issues (including any adaptation of the recorded replies)
