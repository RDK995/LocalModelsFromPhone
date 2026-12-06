TASK M63zm-T3 — diagnose the failed live run (Run 1), routine section (2). Read-only diagnosis; build nothing.

Routing: tier Top, model opus, reason_code AMBIGUOUS, detail "unclear live failure: cause (code vs model answer vs limit) must be found from evidence; no test oracle for a diagnosis".

You are the fresh diagnosing agent. You did not build or run this code. You may read ONLY the inputs listed below.

Goal:
A live end-to-end run of the app with the real local model failed. Find where it went wrong, why, and propose one fix, and write that to the diagnosis file. Do not change any code, test or config.

What happened (runner's one-line result):
"job 291c76df-659d-4038-ba56-46f83f84a757 became stuck: Setup took longer than 30 minutes; the feature became paused: Job 1 (Scaffold Vite + React + Tailwind entry files) is stuck: Setup took longer than 30 minutes"
The report says the owner's real server stayed idle during the run (so this is not a busy-real-server stall). If you find evidence the real server was busy, say so: a stall in such a run is not an app failure.

Inputs you may read:
a. The run folder /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/: report.md, feature.json, jobs/291c76df-659d-4038-ba56-46f83f84a757.json (~480 KB; read it with jq/python in parts: events, model_calls, proposals, approved_scenarios, checks, stage, setup_ms, stuck, decisions, locked_check_send_backs), requests.jsonl (~4.6 MB: never cat it; grep/python only), git-log.txt, runner.log, real-server.jsonl.
b. Code (read only these): server/src/jobs/jobs.ts (setup clock 577, 645-682; markStuck 433-436; SETUP_STAGE 423-429; writeAndProveChecks from 1634; proposeScenarios from 3416; reviewScenarios from 3663; reviewStepDefinitions from 3732; also 4000-4070), server/src/jobs/jobModel.ts (MAX_SETUP_MS at 66), server/src/jobs/jobActions.ts, server/src/jobs/featureJobs.ts (240-300), and any file under server/src/jobs/ or server/src/model*/ that these import for the prompts used in scenario proposal/review and step-definition writing/review. server/scripts/e2e-runner.ts for how the runner answered the app's questions and approvals.
Not given (do not read): .harness/evidence/e2e/round-log.md, any other diagnosis, .harness/e2e/routine.md, .harness/milestones.md, .harness/requirements.md, chat history.

Facts already found (pointers, confirm yourself): job created 14:52:14Z, setup_ms 1813809 at stuck time 15:22:31Z; stage "checking"; stuck.output "Setup took longer than 30 minutes, during the step-definition review."; events show scenario_review 14:57:54, step_file_checks 15:00:53/15:02:28/15:05:57/15:09:40, step_definition_review 15:11:51, checks_sent_back_untestable 15:11:51, then scenario_review again 15:12:56/15:15:31/15:17:07, queued_at 15:17:09.

Questions to settle with evidence (cite job-file fields / event times / code lines):
- How the 30 minutes were spent: per model call durations (model_calls), how many rounds of scenario proposal/review and step-definition writing/review, and what sent the checks back as untestable.
- Whether the time went on slow model calls (a limit too tight for the real local model), on loops of rejected work (the model's answers or the review rules), or on a code fault (e.g. the clock not pausing when it should, a stage repeated needlessly).
- Whether the time the job spent waiting for the runner (owner's answers/approvals) was counted as setup time; check pauseSetupClock/resumeSetupClock against the events.

Acceptance Criteria:
1. /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/diagnosis.md exists with exactly three headed parts, in this order: `## Where it went wrong`, `## Why`, `## Proposed fix`. (A one-line `# Diagnosis: ...` title above them is allowed; nothing else at heading level 2.)
2. Plain words, short sentences. Each claim cites its evidence in brackets (field/event/time or file:line), so a reviewer can check it.
3. If the cause is the model's answer rather than the code, the Why part says so; the fix may then be a prompt or rule change. If more than one cause contributed, rank them with rough minute counts.
4. Proposed fix: one recommended fix, small and specific (what changes, where, and what test would show it works), plus at most one alternative in a sentence. Say what it would cost (e.g. a longer limit means a stuck job takes longer to be noticed).

Files Allowed To Change:
- .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/diagnosis.md (new)

Constraints:
- Read-only everywhere else. No HTTP requests to any server. Do not start, stop or restart anything. Do not run the test suite or the runner. Never read ~/.phone-models*/token.
- Do not run git commit, git add or git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -n '^## ' .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/diagnosis.md
(Expected exactly: "## Where it went wrong", "## Why", "## Proposed fix", in that order.)

Return:
- Summary (3-5 sentences: cause and proposed fix), Files changed, Tests run, Test result, Unresolved issues (anything you could not determine from the allowed inputs)
