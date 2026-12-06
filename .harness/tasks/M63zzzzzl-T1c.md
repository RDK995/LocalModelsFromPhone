TASK M63zzzzzl-T1c — Recording a waiting_to_start event must not change the job's updated_at, so FR75's restart guarantee holds for every stored field; then finish the owner-approved jobsRestart edit

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: small change to T1's uncommitted event-recording code plus finishing T1b's test edit and re-running T1's group.

Goal:
T1 (uncommitted in the working tree: server/src/jobs/jobQueue.ts, server/src/jobs/jobs.ts, server/src/http/jobRoutes.ts, shared/api.ts, new server/src/http/jobsQueueWaitReason.test.ts) records a `waiting_to_start` event on a queued job. T1b (packet .harness/tasks/M63zzzzzl-T1b.md, read it) applied the owner-approved edit to server/src/http/jobsRestart.test.ts (helper withoutWaitReason ~36-41, comparison ~405, new q1 check ~413). That test still fails: q1's stored `updated_at` moves by a few ms after the restart because saving the waiting_to_start event bumps updated_at (evidence .harness/evidence/M63zzzzzl-T1b-restart1.log). The owner's OK covers ignoring only the computed field and the waiting_to_start events; every stored field, updated_at included, must still compare equal. The waiting_to_start event is a diagnostic note, not a change of the job's state, so:
1. Make recording a waiting_to_start event leave the job's `updated_at` (and every other stored field except the events list) unchanged. Comment why (FR228 (1) note, FR75 restart keeps every job's record). Do not change how any other event or state change sets updated_at.
2. Add to server/src/http/jobsQueueWaitReason.test.ts (a new test file of this milestone, editing it is allowed) a check that a waiting_to_start event leaves updated_at unchanged.
3. Re-run the jobsRestart test. If it still fails, and the only remaining difference is the new field / waiting_to_start events in the list comparison at ~401 (`expect(listAfter.filter((j) => j.id !== x)).toEqual(listBefore.filter((j) => j.id !== x));`), apply the same withoutWaitReason helper to both sides there (owner-approved, same comparison). Any other difference: stop and report FAIL; do not change any other expect line.

Relevant Requirements: .harness/requirements.md FR228 (1) lines 4606-4610; FR228 "Unchanged: ... FR75" line 4622. Milestone .harness/milestones.md `## M63zzzzzl` Follow-ups line ~4033 (owner decision). Criteria M63zzzzzl-AC1, M63zzzzzl-AC4.

Acceptance Criteria:
- Every test in the Tests line passes; typecheck 0.
- No existing test file other than server/src/http/jobsRestart.test.ts is edited; in it only the lines approved above change. List every changed/added expect line in jobsRestart.test.ts as file:line old -> new (include T1b's lines).
- FR228 (1) behaviour unchanged otherwise (reason texts, event once per distinct reason, no event for a plainly running holder).

Files Allowed To Change:
- server/src/jobs/jobs.ts, server/src/jobs/jobQueue.ts, server/src/jobs/jobStore.ts
- server/src/http/jobsQueueWaitReason.test.ts
- server/src/http/jobsRestart.test.ts (only as approved above)
- .harness/evidence/M63zzzzzl-T1c-*.log

Constraints:
- Unattended run: never ask questions; never push; never commit; never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it). No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, at most ~8 files per bun test run.
- Another worker is concurrently editing server/scripts/e2e-runner.ts, server/scripts/e2e-driver.ts and server/scripts/*.test.ts; do not touch them; a typecheck error only there is not yours.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRestart.test.ts src/http/jobsQueueWaitReason.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts src/http/jobsPackages.test.ts src/http/jobsStop.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts

Return: Summary; Files changed; Changed expect lines (file:line old -> new); Tests run (counts); Test result; Unresolved issues.
