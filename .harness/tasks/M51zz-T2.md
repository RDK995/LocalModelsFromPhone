TASK

Goal:
Add a replay test of M51zy job 01's recorded model exchange through the server API that shows the third plan attempt and that the third planning request names keeps_working with the coverage rule.

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "replay harness over a recorded job record; needs reading the record format and the M51zw replay style".

Relevant Requirements:
AC65 (a) and FR68 (amended) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md.

Acceptance Criteria:
- M51zz-AC3: A replay of M51zy job 01's recorded model exchange (`.harness/evidence/M51zy/records/01-ts-farewell.json`) through the server API, serving its recorded replies in recorded order, shows a third plan attempt made after the two recorded plans that leave `keeps_working` uncovered, and that third planning request names `keeps_working` with the coverage rule.

Context (decided in task T1, already on disk and committed): MAX_PLAN_ATTEMPTS is now 3 in server/src/jobs/jobs.ts and planTasks() adds to every planning request a list of the approved scenarios by name with label plus a sentence that each one, keeps-working scenarios included, must be listed under a task. Read planTasks() to see the exact wording and assert on it. The new tests from T1 are in server/src/http/jobsPlanThirdAttempt.test.ts.

Relevant Files:
- .harness/evidence/M51zy/records/01-ts-farewell.json (the record; read its structure: model_calls with step, requests/replies, the approved scenarios, the job request)
- server/src/http/jobsProposalPlainWords.test.ts (M51zw-AC4: the established style for replaying a recorded exchange through the server API with a scripted fake Ollama — copy its approach)
- server/src/jobs/jobs.ts planTasks()

Files Allowed To Change:
- server/src/http/jobsPlanReplay01.test.ts (new)
- a small fixture under server/src/http/fixtures/ (new) ONLY if the existing replay test uses that pattern; otherwise read the record from .harness/evidence at test time as the existing replay test does.

Constraints:
- Serve the recorded replies in recorded order for every step up to and including the two recorded plan replies; after those, the third planning request is the thing under test — capture it and assert (a) it is a third "plan" call, (b) its content names keeps_working with its label, (c) it states the coverage rule. What the fake replies to the third call is up to you (e.g. a plan that covers every scenario, or end the test there) — say which in the return.
- Assert also that the two recorded plans are rejected for leaving keeps_working uncovered (plan_rejected events).
- Do not modify server/src/jobs/jobs.ts or any existing test. If the replay cannot work without a production change, STOP and return BLOCKED with the reason.
- Show the test fails on the baseline: run it with jobs.ts temporarily at c1a14fa content? NO — do not use git stash or checkout of files. Instead state in your return which assertion would fail at c1a14fa (MAX_PLAN_ATTEMPTS 2 means no third plan call) — that is sufficient.
- Owner instruction: NEVER run the full `bun test`. Run only focused files from server/ in the FOREGROUND.
- Do not git commit, git stash, or git add. Do not introduce dependencies. Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlanReplay01.test.ts src/http/jobsPlanThirdAttempt.test.ts src/http/jobsProposalPlainWords.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact command)
- Test result
- Unresolved issues
