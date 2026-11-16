# M63zzzzzze cycle 1 review

Verdict: CHANGES REQUIRED (1 IMPORTANT, 1 OPTIONAL; all 5 criteria PASS)

Reviewer: Top (opus), baseline d7dcd068, HEAD 6cd506b9. Full suite not run: caller and owner standing rule (focused groups only; full suite exceeds shell limit). No architectural drift found (new scripts follow the server/scripts e2e-stub-model / fake-ollama pattern; no C16 change).

Validation (reviewer run, log .harness/evidence/M63zzzzzze-review.log):
- group1 (scripted-model, replay, replay-planted, dry-run, test-server): 29 pass 0 fail
- group2 (e2e-runner x3, gateCorpus): 181 pass 0 fail
- default replay: exit 0 PASS, 7.4 s, no refusals, no model failures, no unused replies, no 7789 in out dir
- planted replay: exit 1, gate check_failed | step worker turns | reason task 1: The unit check failed (bun test src/wordCount.test.ts, exit 1).
- typecheck: tsc --noEmit clean
- server/src: no change in this milestone's commits (only M63zzzzzzda 13556c49); test files: 0 removed lines

Acceptance Criterion: M63zzzzzze-AC1
Implementation Evidence: .harness/e2e/known-good/e2e-word-count/manifest.json (17 steps; 9 with 14 reply files, 8 not_asked each with a reason in README.md table), README.md names 349adc5d (written) and 62abb120 (final replay)
Test Evidence: reviewer default replay exit 0, no refusals, no model failures, 0 unused replies (formats accepted by the server)
Result: PASS

Acceptance Criterion: M63zzzzzze-AC2
Implementation Evidence: server/scripts/e2e-scripted-model.ts loadKnownGood/classifyStep/startScriptedModel
Test Evidence: server/scripts/e2e-scripted-model.test.ts (a)-(g): order, interleaving, request log, unexpected (500, keys named), exhausted (step named), text markers, messages log; 29/0 in group1
Result: PASS (edge-case misnaming recorded as a finding below)

Acceptance Criterion: M63zzzzzze-AC3
Implementation Evidence: server/scripts/e2e-replay.ts main (own test server on replayPort, temp home, scripted model, runFeature, replay.json/md)
Test Evidence: reviewer run `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count --out-dir /tmp/m63e-review/default` exit 0 PASS, 7.4 s (real 7.72 s), port 54394, no "7789" in out dir; e2e-replay.test.ts replayPort test
Result: PASS

Acceptance Criterion: M63zzzzzze-AC4
Implementation Evidence: e2e-replay.ts writePlantedBunShim + --plant-refusal / E2E_REPLAY_PLANT_REFUSAL (test-only, inert otherwise), refusalsFrom listing
Test Evidence: reviewer planted run exit 1, "gate check_failed | step worker turns | reason task 1: The unit check failed (bun test src/wordCount.test.ts, exit 1)."; server/scripts/e2e-replay-planted.test.ts passes; e2e-replay.test.ts refusalsFrom tests
Result: PASS

Acceptance Criterion: M63zzzzzze-AC5
Implementation Evidence: no server/src file in commits 0442289a, 349adc5d, 4a805573, 7d28b6e5 (only M63zzzzzzda 13556c49 in range); test-file diff has 0 removed lines
Test Evidence: group2 incl. src/jobs/gateCorpus.test.ts 181 pass 0 fail; group1 29 pass 0 fail; tsc --noEmit clean
Result: PASS

Severity: IMPORTANT
Problem: classifyStep serves a request for a not_asked step that has a text marker from the same-keys step without one. A "feature checks rewrite" request (keys feature,scenarios + "The last answer was turned down") is classified as step "feature checks", so the failure reads `exhausted step "feature checks"` instead of an unexpected request for "feature checks rewrite". Reviewer probe: classifyStep(manifest, {keys feature,scenarios, text "The last answer was turned down ..."}) -> {"step":"feature checks"}.
Evidence: server/scripts/e2e-scripted-model.ts classifyStep (the `asked` filter drops not_asked text matches before the "a step with a text match wins" rule); the KnownGoodStep.not_asked doc says "asking it is an unexpected step"; manifest.json "feature checks" / "feature checks rewrite" pair; test (e) does not cover a not_asked text-marked step
Why it matters: AC2/FR244 (2) want an unexpected step reported by name. For the FR244 (3) loop, "exhausted feature checks" points at a missing reply, while the truth is that the server turned the checks down and asked for a rewrite; the wrong step name sends diagnosis the wrong way. The same will happen for any later feature whose manifest marks a text-marked variant not_asked.
Suggested correction: in classifyStep apply text precedence before the not_asked filter: if any key match has a matching text marker, restrict to those; if all of them are not_asked, return step null with "unexpected step: ... not_asked step(s) <name>". Add a unit test in e2e-scripted-model.test.ts with an asked untexted step plus a not_asked texted step on the same keys, asserting the texted request fails as unexpected naming the not_asked step.

Severity: OPTIONAL
Problem: replayVerdict checks the runner result before refusals, so when a refusal makes the run stop (planted run) the printed final line names the scripted-model failure ("exhausted step worker turns") rather than the gate refusal that caused it.
Evidence: server/scripts/e2e-replay.ts replayVerdict (runner check first); reviewer planted run final line "FAIL e2e-word-count: the runner did not pass: stopped at the first scripted-model failure: exhausted step ..."
Why it matters: M63zzzzzzg's driver step will likely read the final line; the cause (gate, step, reason) is only in replay.md/json.
Suggested correction: check refusals before the runner/model-failure checks in replayVerdict (and add a verdict test where runner fails and a refusal exists, asserting the reason names the gate).
