TASK (M63zzzzzzj T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: new KNOWN_REPAIRS entry plus protected-hash bookkeeping in knownRepairsFirst, route-tested)

Goal:
When a later job's planned button lands inside a list item and an EARLIER job's locked (protected) test fails only because the item text now also contains the button's text, a fixed known repair widens those exact text checks to "contains", commits it, keeps the protected test hash in step and re-runs the check. Code decides this case, so the off-limits review model is never asked.

Relevant Requirements:
.harness/requirements.md FR247 parts (2) and (4) (lines 5225-5269), AC246 (lines 7210-7216). Milestone: .harness/milestones.md section "## M63zzzzzzj" (### Outcome, "Fix (FR247 (2))"). Diagnosis: .harness/evidence/e2e/2026-11-17T02-51-15-527Z-b7jxqq/diagnosis.md (it quotes this run's two failure outputs: received "Buy milkDelete" / "FirstDelete"; the job events under .harness/evidence/e2e/2026-11-17T02-51-15-527Z-b7jxqq/jobs/ hold the full green-run output, use it verbatim for the test's failure output). Job 2's real locked test: server/fixtures/red-tests/tests/2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1.json (src/ListScreen.test.tsx; li text checks at lines 26, 42, 43).

Already built (T1, commit 00084756): server/src/jobs/redRules.ts exports widenContainerText(source) -> { source, changes } (changes carry line numbers). Reuse it to decide "a line (1)'s rewrite would change" and to do the rewrite; do not write a second matcher.

Design (agreed at planning):
- server/src/jobs/knownRepairs.ts: new KNOWN_REPAIRS entry named "container-text-widened", appended AFTER "matcher-message-dropped" (order of existing entries unchanged). It applies only when ALL hold:
  (i) the blocked file is in the job's protected tests (add what the repair needs to RepairContext as OPTIONAL fields, e.g. protectedTests?: readonly string[] and scenarioTexts?: readonly string[]; existing callers/tests that build a RepairContext must keep compiling unchanged);
  (ii) every failure pointer in the run output for that file is a toBe / toEqual on .textContent at a line widenContainerText would change (parse the bun test failure output the way the existing entries parse output; look at how matcher-message-dropped / others find failing lines);
  (iii) each failure's received text contains its expected text; and
  (iv) the extra text (received with the expected text removed once, trimmed) equals a text the current job's approved scenarios require: from job.approved_scenarios, the X in steps `the page has an element {string} with the text "X"` or `I click the button with the text "X"` (read how approved scenarios are stored on the job; extract X with a fixed regex for those two step shapes).
  run: rewrite only those failing lines to toContain (widenContainerText's output restricted to the failing lines), returning commit [file] and the new content, the same RepairRun shape other entries return.
- server/src/jobs/jobs.ts knownRepairsFirst (~5473-5550): pass the new context fields (protected tests list from job.protected_tests, scenario texts from job.approved_scenarios). Today the protected hash is kept in step only when the repaired file is opts.lockedRedTest (~5542-5545, lockRedTest(job.protected_tests, ...)). Extend: when the repaired file is in job.protected_tests, update its hash the same way, and update any stored red test of the same file (ctx.redTests entries whose path is that file) the way the lockedRedTest case does. Then the existing path re-runs the check. When the repair clears the block, no off_limits_decision model call happens (that is today's behaviour for a cleared repair; confirm it).
- No prompt, reply schema, menu phrase or off-limits model prompt change.

Acceptance Criteria (M63zzzzzzj-AC2):
- Unit tests in a NEW file server/src/jobs/knownRepairsContainerText.test.ts (do not edit knownRepairs.test.ts): with job 2's locked test content and this run's two failure outputs and scenario texts ["Delete"] -> applies, rewrites exactly the failing lines to toContain, nothing else changes; with scenario texts not containing "Delete" (e.g. ["Remove"]) -> does not apply; with the file NOT in protected tests -> does not apply; a failure on a button text check -> does not apply.
- Route test in a NEW file server/src/http/jobsOffLimitsContainerText.test.ts, modelled on server/src/http/jobsOffLimitsRepair.test.ts (copy its helpers, do not edit it): job 2's locked src/ListScreen.test.tsx is a protected test; the current job's approved scenarios require the "Delete" button; the green run fails with this run's two failure outputs, then (after the repair) passes. Assert: the two (or all failing) lines are widened in the committed file, the protected test hash equals the sha256 of the widened file, the re-run passes, the model was never asked for an off_limits_decision (count model calls by kind as jobsOffLimitsRepair.test.ts does). Second case: approved scenarios without "Delete" -> the repair does not apply (the off-limits path proceeds as today).
- Red first: save failing output to .harness/evidence/M63zzzzzzj-T2-red.log, showing a behavioural failure (the repair not applying / hash not updated), not only a missing export.
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/knownRepairs.ts (RepairContext line 12, KNOWN_REPAIRS line 47)
- server/src/jobs/jobs.ts (offLimitsBlock ~5426, knownRepairsFirst ~5473-5550, lockRedTest use ~5545)
- server/src/jobs/redRules.ts (widenContainerText, read only unless a small export is needed)
- server/src/jobs/knownRepairs.test.ts, server/src/http/jobsOffLimitsRepair.test.ts, server/src/http/jobsOffLimitsRepairRed.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/knownRepairs.ts
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts (only an added export/helper if needed)
- server/src/jobs/knownRepairsContainerText.test.ts (new)
- server/src/http/jobsOffLimitsContainerText.test.ts (new)
- .harness/evidence/M63zzzzzzj-T2-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzj-rules.txt and follow every line.
- If another production file must change, stop before editing it and say which and why in your return (do not change it).

Tests:
cd server && bun test src/jobs/knownRepairsContainerText.test.ts src/http/jobsOffLimitsContainerText.test.ts src/jobs/knownRepairs.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsDecision.test.ts src/jobs/redContainerText.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues

----
AMENDMENT (owner decision 2026-11-17; this overrides anything above it that conflicts)

(A) One-off OK: server/src/jobs/knownRepairs.test.ts line 26 changes ONLY by appending "container-text-widened" to the expected KNOWN_REPAIRS name list:
  old: expect(KNOWN_REPAIRS.map((r) => r.name)).toEqual(["react-tsconfig-settings", "tsconfig-dom-lib", "server-files-commit", "fr223-fixed-rules", "matcher-message-dropped"]);
  new: expect(KNOWN_REPAIRS.map((r) => r.name)).toEqual(["react-tsconfig-settings", "tsconfig-dom-lib", "server-files-commit", "fr223-fixed-rules", "matcher-message-dropped", "container-text-widened"]);
  Nothing else in that file changes. Any OTHER existing expect line change is still a stop (return BLOCKED).
(B) Scope of the rewrite: the container-text-widened repair widens EVERY exact container textContent check that widenContainerText would change in each test (it/test block) that holds a failing line - for job 2's src/ListScreen.test.tsx that is lines 26, 42 and 43 - still only when EVERY reported failure meets conditions (i)-(iv). Checks in tests (it/test blocks) with no failing line are left alone. The unit tests and route test must assert this scope (line 43 widened too; the re-run passes).

Files Allowed To Change (added): server/src/jobs/knownRepairs.test.ts (line 26 only, as in (A)).

Previous Attempt (attempt 3, Mid/sonnet, 2026-11-17): implementation and both new test files were written and are still in the working tree (uncommitted): server/src/jobs/knownRepairs.ts, server/src/jobs/jobs.ts (modified), server/src/jobs/knownRepairsContainerText.test.ts, server/src/http/jobsOffLimitsContainerText.test.ts (new), .harness/evidence/M63zzzzzzj-T2-red.log. Its tests: 42 pass 1 fail (the failure was knownRepairs.test.ts:26, now allowed by (A)); typecheck 0; planReplay 5/0; redReplay 11/0. It stopped BLOCKED for (A) and because widening only the failing lines leaves line 43 failing (bun stops a test at its first failing expect), which (B) now resolves. Continue from that working tree: READ and check it critically (it was never verified), apply (A) and (B), make sure the red evidence is behavioural, and bring the Tests line to all-pass. Do not delete the existing work; edit it.

Previous Attempt (attempt 3 resumed after the amendment, Mid/sonnet, 2026-11-17): worker PASS; verifier FAIL. Packet Tests 43 pass 0 fail, typecheck 0, replays 16/0, scope OK, tests weakened NO (only knownRepairs.test.ts:26 per (A); redRules.ts only the added export testStartLines). Falsified on:
  1. The route test server/src/http/jobsOffLimitsContainerText.test.ts runs on a synthetic src/list.test.ts (checks at lines 10, 12), not on job 2's real locked src/ListScreen.test.tsx (content from server/fixtures/red-tests/tests/2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1.json) with this run's failure outputs (received "Buy milkDelete" / "FirstDelete"). It must use job 2's real file and assert lines 26, 42 AND 43 are widened in the committed file (keep the synthetic case too if useful).
  2. Amendment (B)'s other half is untested: a widenable exact container textContent check in an it/test block with NO failing line must be left unchanged. Add a unit case (and assert it in the route test) using a test source that has such a block.
  3. Remove the debug console.error("DEBUG", ...) at jobsOffLimitsContainerText.test.ts:~180.
  4. Red evidence: re-capture red for the new/strengthened assertions (e.g. for (B)'s scope) without discarding work - e.g. write the new assertions, temporarily narrow the behaviour in code to see them fail, save that output appended to .harness/evidence/M63zzzzzzj-T2-red.log, then restore. A missing export is not behavioural red.
The production code was otherwise judged in scope; keep it, change it only if the new tests show a defect.
Escalated: Top tier (attempt 4, the last rung).
