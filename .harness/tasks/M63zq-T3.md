TASK M63zq-T3 — diagnose the failed live run (Run 3), routine section (2). Read-only diagnosis; build nothing.

Routing: tier Top, model opus, reason_code AMBIGUOUS, detail "unclear live failure: a job's step definitions failed their checks 4 times, last at the red gate; cause must be found from evidence and code, and the proposed fix is taken without the owner's review".

You are the fresh diagnosing agent. You did not build or run this code. You may read ONLY the inputs listed below.

Goal:
An end-to-end run of the app on a test-only copy of the server failed. Find where it went wrong, why, and propose one fix, and write that to the diagnosis file. Do not change any code, test, config or data.

What happened (runner's one-line result):
"FAIL e2e-front-end-screen (feature 79478229-2df7-46fa-8fbf-f828c3f8671d): job f80c1dc1-a1c9-4fc6-8721-048e2b0c7b83 became stuck: The step definitions failed their checks 4 times; the last failure was the red gate.; the feature became paused: Job 1 (Create Vite entry point and app shell) is stuck: The step definitions failed their checks 4 times; the last failure was the red gate."
The report says the owner's real server stayed idle during the run. If a report said the real server became busy, a stall in that run would not be an app failure; here it did not.

Inputs you may read:
a. The run folder /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/: report.md, feature.json, jobs/ (the job record), requests.jsonl, git-log.txt, runner.log, real-server.jsonl.
b. Code (read only these, under /Users/ryankenny/Projects/CodingHarnessv2/server/): src/jobs/jobs.ts (the step-definition check loop and where "failed their checks" is produced), src/jobs/stepDefinitions.ts, src/jobs/redGate.ts, src/jobs/redGateTypescript.ts, src/jobs/featureChecks.ts, src/jobs/taskChecks.ts, and any prompt file those import for writing step definitions (follow imports only, and say which you read). Also .harness/e2e/test-features.json (feature (a)'s request and fixed answers).
c. You may LIST (ls) the test home ~/.phone-models-test and read files under its worktrees/ or projects/ folder for this feature's project (e2e-front-end-screen) to see what step definitions and files the job wrote. Never read ~/.phone-models*/token.
Not given (do not read): .harness/evidence/e2e/round-log.md, any other diagnosis.md, .harness/e2e/routine.md, .harness/milestones.md, .harness/requirements.md, the owner's chat.

Questions to settle with evidence (cite file:line or record field/time):
- What did each of the 4 step-definition attempts fail on (which check, which message)? What did the red gate expect and what did it see on the last one?
- Is the cause the app's code (the check or the gate is wrong, or feedback to the model is missing/misleading), the model's answer (it kept writing the same wrong thing despite clear feedback), or the test setup?
- What one change would most likely let this job pass next time, and what test would show it works?

Acceptance Criteria:
1. /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md exists with exactly three headed parts, in this order: `## Where it went wrong`, `## Why`, `## Proposed fix`. (A one-line `# Diagnosis: ...` title above them is allowed; nothing else at heading level 2.)
2. Plain words, short sentences. Each claim cites its evidence in brackets (field/time or file:line). If the cause is the model's answer rather than the code, say so in Why; the fix may then be a prompt or rule change.
3. Proposed fix: one recommended fix, small and specific (what changes, where, and what test would show it works), plus at most one alternative in a sentence. Say what each costs, whether it changes app code, setup only, or a prompt, and whether it would need any existing test's assertions changed (yes/no, which). If you can find no fix, say plainly "No fix proposed" and why.

Files Allowed To Change:
- .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md (new)

Constraints:
- Read-only everywhere else. No HTTP requests to any server. Do not start, stop or restart anything. Do not run the runner or any test. Do not delete or move anything in ~/.phone-models-test.
- Do not run git commit, git add or git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -n '^## ' .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md
(Expected exactly: "## Where it went wrong", "## Why", "## Proposed fix", in that order.)

Return:
- Summary (3-5 sentences: cause and proposed fix, whether it changes app code, and whether it needs any test assertion changed), Files changed, Tests run, Test result, Unresolved issues
