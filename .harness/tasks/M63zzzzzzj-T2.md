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
