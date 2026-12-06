TASK M63zo-T3 — diagnose the failed live run (Run 2), routine section (2). Read-only diagnosis; build nothing.

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "failure is a 0.1 s launch refusal with the server's reason stated; diagnosis needs reading a small run folder and two scripts, not a live-failure hunt".

You are the fresh diagnosing agent. You did not build or run this code. You may read ONLY the inputs listed below.

Goal:
An end-to-end run of the app on a test-only copy of the server failed. Find where it went wrong, why, and propose one fix, and write that to the diagnosis file. Do not change any code, test, config or data.

What happened (runner's one-line result):
"FAIL e2e-front-end-screen: POST /v1/projects was refused with 409: A project named \"e2e-front-end-screen\" already exists."
The report says the owner's real server stayed idle during the run.

Inputs you may read:
a. The run folder /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/: report.md, jobs/, requests.jsonl, git-log.txt, runner.log, real-server.jsonl (feature.json may be absent; say so if it is).
b. Code (read only these): server/scripts/e2e-runner.ts (how it names and creates the test project, and what it does when the project exists), server/scripts/test-server.ts (what start/stop/restart do to the test home's jobs/features/projects folders), the server route that answers POST /v1/projects with 409 (find it under server/src/ with grep for "already exists"; read only that handler and the store function it calls), and .harness/e2e/test-features.json.
c. You may LIST (ls, not read file contents of token files) the test home ~/.phone-models-test and read its projects file / features folder to confirm what is left there. Never read ~/.phone-models*/token.
Not given (do not read): .harness/evidence/e2e/round-log.md, any other diagnosis, .harness/e2e/routine.md, .harness/milestones.md, .harness/requirements.md.

Questions to settle with evidence (cite file:line or field):
- Did the run reach the feature or the model at all, or did it stop before anything of the app's feature path ran?
- What is the existing project with that name, and where did it come from (dates/ids in the test home)?
- Is anything in the runner or the test server meant to clear or reuse an earlier run's project? Is this a fault in the app (server), in the test tooling (runner / test-server script), or in how the test copy was prepared?

Acceptance Criteria:
1. /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md exists with exactly three headed parts, in this order: `## Where it went wrong`, `## Why`, `## Proposed fix`. (A one-line `# Diagnosis: ...` title above them is allowed; nothing else at heading level 2.)
2. Plain words, short sentences. Each claim cites its evidence in brackets (field/time or file:line).
3. Proposed fix: one recommended fix, small and specific (what changes, where, and what test would show it works), plus at most one alternative in a sentence. Say what each costs, and whether it is a one-off clean-up of the test copy or a change to code.

Files Allowed To Change:
- .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md (new)

Constraints:
- Read-only everywhere else. No HTTP requests to any server. Do not start, stop or restart anything. Do not run the runner or any test. Do not delete or move anything in ~/.phone-models-test.
- Do not run git commit, git add or git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -n '^## ' .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md
(Expected exactly: "## Where it went wrong", "## Why", "## Proposed fix", in that order.)

Return:
- Summary (3-5 sentences: cause and proposed fix), Files changed, Tests run, Test result, Unresolved issues
