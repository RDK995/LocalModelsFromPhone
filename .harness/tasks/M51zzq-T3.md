TASK M51zzq-T3 — offline replays of M51zzi try 7 jobs 02 and 05 show the locked-check send-back

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — replay tests through the server API with a scripted fake Ollama, following existing replay tests.

Goal:
Two replay tests prove that, with the M51zzq-T1 rung in place, M51zzi try 7's job 02 (TypeScript) and job 05 (Python) — replayed through the server API with the fake model replying as recorded up to that point — send their step definitions back at task 1's fresh-retry failure (attempt 3) instead of splitting the task.

Relevant Requirements:
- AC77 (.harness/requirements.md lines 1443-1459, last sentence), FR67 amendment "A locked check that keeps failing goes back" (~lines 647-665), FR71 (~710-720).
- Milestone criterion M51zzq-AC5: "Offline replays of M51zzi try 7's job 02 and job 05 records (`.harness/evidence/M51zzi/try7/records/`) through the server API, with the fake model replying as recorded up to that point, show the send-back firing at task 1's fresh-retry failure instead of the split."

Background (read, do not change):
- The rung (from T1, already committed): in climbLadder (server/src/jobs/jobs.ts) after task attempt 3 (the fresh retry) fails, if attempts 2 and 3 both failed at the scenarios check on a shared scenario and the per-job cap of 2 (shared with mislabel send-backs) is not spent, the job pushes a `step_definitions_sent_back` event and a `locked_check_send_backs` entry (job record field; see server/src/jobs/jobStore.ts LockedCheckSendBack), resets to the starting commit and asks the step-definition writer again. See server/src/http/jobsLockedCheckSendBack.test.ts for how T1 drove it.
- Diagnosis: .harness/evidence/M51zzi/try7/diagnosis.md (job 02: module-level `let title` never reset leaks "Dr" into the keeps-working scenario; job 05: `context.greet_func` set in one Given only). Records: .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json and 05-py-greet-shout.json (each has `model_calls` with request/reply, `events`, `checks`). Job 05's record already contains one mislabel send-back (checks_sent_back) before the work started, so this send-back is its 2nd and still within the cap of 2.
- Existing replay pattern to copy: server/src/http/jobsMislabelReplay05.test.ts, server/src/http/jobsMislabelReplay02.test.ts, server/src/http/jobsSplitReplay04.test.ts, server/src/http/jobsSettledLabelsReplay02.test.ts (real project via createProject, fake Ollama serving recorded replies in recorded order, real red gate and checks).

Acceptance Criteria:
- New test file(s) replay job 02 and job 05: serve the recorded model replies in order (all replies up to and including task 1's attempt-3 worker turns); the replayed job reaches task 1's attempt-3 failure on the scenarios check with the same scenario as attempt 2 (assert the scenario name from the record), and then the job record shows a `step_definitions_sent_back` event and one new `locked_check_send_backs` entry naming that scenario, with NO `task_split` event and no split model call before it.
- Assert the next model request after the send-back is a step-definition request (step "step_definitions") whose request text names the scenario, contains a trimmed failure excerpt and lists the step-definition file(s) being replaced.
- After that point the fake model may reply with anything (e.g. "{}") — the test need not drive the rewrite to completion; stop/end the job cleanly (e.g. throw-away or let it go stuck) so the test does not leave background work running after it finishes.
- If the recorded replies cannot reproduce the scenario-check failures on the real red gate/checks (e.g. a recorded reply depends on environment), report exactly which turn diverges in Unresolved Issues and return FAIL rather than weakening the assertion.

Relevant Files:
- .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json, 05-py-greet-shout.json (read-only; do not modify anything under .harness/evidence/M51zzi/)
- server/src/http/jobsMislabelReplay05.test.ts, server/src/http/jobsMislabelReplay02.test.ts, server/src/http/jobsLockedCheckSendBack.test.ts
- server/src/jobs/jobs.ts (read-only)

Files Allowed To Change:
- server/src/http/jobsLockedCheckReplay02.test.ts (new)
- server/src/http/jobsLockedCheckReplay05.test.ts (new)
- .harness/evidence/M51zzq-T3-worker.log

Constraints:
- Follow existing repository patterns. Do not change production code or existing tests. No dependencies.
- If production code seems wrong for the replay, do not fix it: report it under Unresolved Issues with the evidence.
- Never run the full server suite; never run anything in the background. No live Mac job, no server restart. Commit nothing.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
