TASK M51zzu-T1b — bring the M51zzq-AC5 job 02 replay test in line with FR88 (owner standing OK of 2026-10-24)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one existing test file rewritten to the assertions stated below; no production code; the test run settles it.

Background (facts already established, do not re-derive):
- server/src/http/jobsLockedCheckReplay02.test.ts (M51zzq-AC5) replays M51zzi try 7 job 02's recorded model replies (.harness/evidence/M51zzi/try7/records/02-ts-greet-title.json). Its recorded first step-definition reply (model_calls[4]) leaks a module-level `title` between scenarios (`let title` in features/steps/job-<id>.steps.ts, changed by `Given("the name is {string}")` ... and never reset per scenario).
- The test passed at 712a7a7 and FAILS since M51zzt (8cdfeaa): FR88's known-trap check now catches that reply at step-definition attempt 1 as trap (4) ("known-trap check failed - trap (4) in features/steps/job-<id>.steps.ts: Given(\"the name is {string}\")"), so the reply never reaches the red gate or the tasks, and the locked-check send-back the test waits for is never reached; the job ends stuck after the remaining replies are rejected.
- The owner's standing OK (requirements.md Decisions, "Owner-approved edits to existing tests", 2026-10-24, lines ~2472-2483) allows editing an existing test only where it asserts behaviour that FR88 replaces. This test asserts that these leaking step definitions reach the scenarios check and get sent back; FR88 replaces exactly that by catching them before the red gate. The orchestrator has judged this edit covered and will list it by commit.

Goal:
Edit ONLY server/src/http/jobsLockedCheckReplay02.test.ts so it replays the same recording and asserts what now happens:
- Serve the recorded replies model_calls[0..4] (questions, proposals, review, the first step_definitions reply) in recorded order, then "{}" for everything after; keep the existing answers/approve flow.
- Wait until a second step_definitions request has been made (or the job leaves "running"), then stop the job as the test does now, and wait for it to settle.
- Assert: a `step_trap_check` event exists whose detail names the job's `.steps.ts` file and "trap (4)"; the step-definition request after it (the second request whose `format.properties.files` is set) carries that trap reason in its user text; there is no `step_definitions_sent_back` event, no `task_split` event, and `job.model_calls` has no "split" step.
- Keep the existing structural checks on the recording that still hold (e.g. calls[4].step is "step_definitions").
- Rewrite the header comment so it says plainly: since M51zzt (FR88) the recorded try 7 job 02 step definitions are caught at attempt 1 as trap (4) — the leak that made the locked check fail in try 7 — so this replay no longer reaches the locked-check send-back; the send-back path itself stays covered by jobsLockedCheckSendBack.test.ts and jobsLockedCheckResume.test.ts. Keep the describe/it names recognisable (keep "M51zzq-AC5" in them and add "FR88").
- Look at how server/src/http/jobsStepTrapsState.test.ts (M51zzt trap (4) API test) reads step_trap_check events and request texts, and copy its style.

Relevant Requirements:
- .harness/requirements.md FR88 (886-901), FR67 (606-684), AC77, the Decisions entry at ~2472-2483.

Acceptance Criteria:
- M51zzu-AC3 (this part): the existing locked-check send-back tests pass; this edit is made only under the 2026-10-24 standing OK.

Relevant Files:
- server/src/http/jobsLockedCheckReplay02.test.ts (the file to edit)
- server/src/http/jobsStepTrapsState.test.ts (style reference, read only)
- .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json (read only)

Files Allowed To Change:
- server/src/http/jobsLockedCheckReplay02.test.ts

Constraints:
- Do not change any production code or any other test. Do not weaken other assertions beyond what the goal states.
- Never run the full server suite. Run only the command below, in the foreground; never background anything. No live Mac job, no server restart. Do not modify anything under .harness/ (you may write your log to .harness/evidence/M51zzu-T1b-worker.log only).
- Commit nothing; do not stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckReplay02.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
