TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - one new branch in the e2e runner's job tending plus a new stub-server test; bounded to one production file, test oracle is a stub server.

Goal:
The end-to-end test runner (server/scripts/e2e-runner.ts) answers a job's own clarifying questions (job state "waiting_for_you" with waiting_for "answers") with the option each question marks as suggested, instead of failing the run, logs each answer, and lists the answers in a "Job questions" section of report.md.

Relevant Requirements:
FR161 / AC159 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR161\|AC159'; read only those entries). Background: a job on the trial model asked three clarifying questions, each with a suggested option; tendJob failed the run with "job <id> is waiting for answers, which the runner does not answer".

Acceptance Criteria:
- M63zzo-AC1: With a stub server, a job waiting for answers with two questions, the first having its suggested option second and the second having no suggested option, gets exactly one POST /v1/jobs/<id>/answers with { answers: [{ question: 0, option: 1 }, { question: 1, option: 0 }] }; a second read of the same waiting round posts nothing more; the run goes on to the job's approval and sign-off and passes.
- M63zzo-AC2: In that run the runner log (runner.log in the run folder, written from `say`) has a line per answered question naming the job, the question and the option picked, and report.md has a "## Job questions" section listing them; a run with no job questions has "- none" there.
- M63zzo-AC3: no existing test's expect line changes or is removed (library_step and task_question waits still fail with "job <id> is waiting for <x>, which the runner does not answer"); server typecheck and the focused tests below pass.

Design (decided; follow it):
- In tendJob, inside `if (job.state === "waiting_for_you")`, before the `waiting_for !== "approval"` throw, add: `if (job.waiting_for === "answers") { await answerJobQuestions(id, job); return; }`.
- Beside answeredPackages / packageLog (~line 290) add `const answeredJobQuestions = new Set<string>();` and `const jobQuestionLog: string[] = [];` with a short FR161 doc comment in the same style.
- answerJobQuestions(id, job): questions = job.questions ?? []; key = `${id}:${questions.length}`; if the set has the key, return (once per round); add the key; for each question index n, option k = index of the first option with suggested === true, else 0; build answers [{ question: n, option: k }]; for each, `say(...)` one line naming the job id, the question number and text, and the option number and label picked (e.g. `job <id> asked question <n> "<question>"; the runner picked option <k> "<label>"`), and push a report line (e.g. `- job <id>, question <n> "<question>": option <k> "<label>"`); then ONE call("POST", `/v1/jobs/${id}/answers`, { answers }). Job question shape (shared/api.ts ~line 437): { question: string; options: Array<{ label: string; suggested: boolean }> }.
- In the report array add, right after the "## Package requests" block, `"## Job questions", "", ...(jobQuestionLog.length > 0 ? jobQuestionLog : ["- none"]), ""`.
- Do not change: chooseAnswers and the feature question rounds (/v1/features/<id>/answers), the package branch, the approval branch, the error text for other waiting_for values, any server/src code, any prompt, or the mobile app.

Red -> Green -> Refactor: write the new test first and confirm it fails on the unchanged runner (it will fail with "is waiting for answers, which the runner does not answer"), then implement.

New test: server/scripts/e2e-runner-job-questions.test.ts. Model it on server/scripts/e2e-runner-package-answers.test.ts (read it in full: its stub server on a free loopback port, how it plays one feature with one job, how it calls runFeature and reads the run folder's report.md and runner.log). The stub job first shows waiting_for_you / waiting_for "answers" with the two questions in AC1, and repeats that same waiting record once more after the answers POST (a stale read) so a runner that does not remember would post twice; the stub records every answers body. After answers it goes to waiting_for "approval" (proposals), then ready_for_sign_off after approve, then approved after sign-off, and the feature reaches done - copy whatever the existing stub does for approval/sign-off/feature done. Assert: exactly one answers POST with body exactly { answers: [{ question: 0, option: 1 }, { question: 1, option: 0 }] }; the run result passes; runner.log has one line per question naming the job id, the question and the option; report.md has "## Job questions" listing both. A second case: a run with no job questions has "## Job questions" followed by "- none" (a stub job that goes straight to approval is enough).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-runner.ts (tendJob ~369-392, answerPackage ~395-407, answeredPackages ~290, report ~440-470)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-runner-package-answers.test.ts (pattern to copy)
- /Users/ryankenny/Projects/CodingHarnessv2/shared/api.ts (~line 430-440, job question type)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-job-questions.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do not edit any existing test file. If an existing test's expect line would need to change, STOP and return FAIL naming it.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzo-HARD-RULES.txt.
- Another worker edits .harness/milestones.md and .harness/archive/ concurrently; do not touch .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-failures.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (the new test's failure on the unchanged runner)
- Unresolved issues
