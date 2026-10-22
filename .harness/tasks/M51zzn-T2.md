TASK M51zzn-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: offline replay test of a recorded job through the server API, following the existing replay-test pattern; no production change expected.

Goal:
Add an offline replay test that feeds M51zzi try 4's job 04-py-farewell recorded model replies, in recorded order, through the server API with a fake Ollama up to and including the FR71 split request, and shows the recorded split (the reply the server accepted live) is now refused by the plan check and the planner is asked again.

Background:
- Record: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try4/records/04-py-farewell.json. It has 75 `model_calls` (each with step, outcome, request, reply, reply_clipped). `task_splits[0]` shows the accepted live split of task 0 (files src/kit/farewell.py + tests/test_farewell.py) into: sub-task 1 files ["src/kit/farewell.py"] with unit command "uv run pytest tests/test_farewell.py", and sub-task 2 files ["tests/test_farewell.py"] (test-only). Find the split call among model_calls (its request's system content starts "A task of a coding job keeps failing. Split it"); the diagnosis (.harness/evidence/M51zzi/try4/diagnosis.md) calls it the call 49 reply. Use it to locate it; trust the record over the number.
- Live, tests/test_farewell.py existed only as an earlier failed attempt's uncommitted (untracked) leftover, so the plan check (validatePlan, server/src/jobs/taskPlan.ts) accepted the split. Task M51zzn-T1 (already committed on this branch) made splitTask (server/src/jobs/jobs.ts) pass the files tracked at the worktree's HEAD to validatePlan, and added NEW_TEST_SAME_TASK_RULE to the split prompt. With that, this split must be refused (sub-task 1 runs a test file that is not tracked and not one of its files; sub-task 2 only adds a new test for code task 1 changes).
- If a recorded reply_clipped is true for a call before the split, check how the existing replay tests deal with clipped replies and do the same, or say so in Unresolved issues.

Relevant Requirements:
- .harness/requirements.md FR71 (lines 683-690), AC55 (lines 1147-1151).

Acceptance Criteria:
- M51zzn-AC3: An offline replay of M51zzi try 4's job 04 record (`.harness/evidence/M51zzi/try4/records/04-py-farewell.json`) through the server API, with the fake model replying as recorded up to the split, shows the recorded split refused by the plan check and the planner asked again.

Concretely the test asserts: the server sent a split request; the recorded split reply was answered by a further split request (a second request whose system content starts "A task of a coding job keeps failing. Split it" and whose user content contains "Your previous split was rejected" and names tests/test_farewell.py); the job's record shows that split model call with outcome "invalid"; and no task_split with the recorded `into` was recorded from that reply. Also assert the split request's system content contains NEW_TEST_SAME_TASK_RULE. After the split is refused, the fake model may reply with anything that ends the run quickly (e.g. "{}"); what happens after the second split request is not part of AC3.

Approach:
- Copy the pattern of an existing replay test of a Python job record. Read first: server/src/http/jobsSettledLabelsReplay02.test.ts, server/src/http/jobsStepParameterReplay01.test.ts, server/src/http/jobsPlanReplay01.test.ts, server/src/http/jobsMislabelReplay05.test.ts (05 is a Python job: see how it creates the Python project, which options it passes to createServer — reviews on/off as the record had them — and how it loads the record's replies). Keep replies in recorded order and assert the requests line up with the recorded steps where those tests do.
- If the worker turns before the split cannot be reproduced offline exactly (e.g. a recorded allowed-check result differs offline so the ladder reaches the split at a different call), do not fake server behaviour: report precisely where it diverges in Unresolved issues and return BLOCKED rather than editing production code.
- Red check: temporarily confirm the test would fail without T1's change by checking out the pre-fix files (`git show 411a718:server/src/jobs/taskPlan.ts` and `git show 411a718:server/src/jobs/jobs.ts` into a scratch copy, NOT the working tree — or reason from the code) and report how you established the Red. Do not leave production files modified.

Relevant Files:
- server/src/jobs/jobs.ts (splitTask), server/src/jobs/taskPlan.ts, the replay tests above, the record above.

Files Allowed To Change:
- server/src/http/jobsSplitReplay04.test.ts (new)
Nothing else. Do not edit production code or other tests.

Constraints:
- Follow existing repository patterns. No new dependencies. Do not commit. Never git stash. Foreground tests only; do NOT run the full server suite (~16 min) — only the files below.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReplay04.test.ts && bun run typecheck

Return:
- Summary (including how Red was established)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
