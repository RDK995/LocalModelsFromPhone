## M63zzo — The test runner answers a job's own clarifying questions with the option the job marked as suggested, instead of failing the run, and lists the answers it picked in the report

Status: DONE

### Outcome

FR161 (AC159). Fix loop round 4's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T07-38-26-452Z-z6mkfx, diagnosis `.harness/evidence/e2e/2026-11-08T07-38-26-452Z-z6mkfx/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Test-runner code only. Cause: job 1 (990063cb, "Build the App component and CSS") asked three clarifying questions on qwen3.6:35b-a3b (package manager, Vite config format, React render call; each with a suggested option) and went to waiting_for_you / waiting_for "answers"; tendJob in server/scripts/e2e-runner.ts (~line 369-392) handles only "package" and "approval" and failed the run with "is waiting for answers, which the runner does not answer". The server behaved as built. Fix: tendJob handles waiting_for "answers": once per job round (a set keyed by job id and question count, beside answeredPackages ~line 290), POST /v1/jobs/<id>/answers with { answers: [{ question: n, option: k }] } for every question, k = first option with suggested: true, else 0; a runner log line per answer (say) and a "Job questions" section in report.md (~line 460, beside "Package requests"), "- none" when empty. Unchanged: other waiting_for values (library_step and task_question still fail with today's reason), chooseAnswers and the feature question rounds, the server, the app and every prompt. Signals: none (1 production file, server/scripts/e2e-runner.ts; 1-2 worker tasks; one outcome). Recon (planning): e2e-runner-package-answers.test.ts and e2e-runner-package.test.ts expect library_step and task_question to fail with "... which the runner does not answer" (kept); no test expects "answers" to fail; no existing test matches report.md section lists exactly; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. New test beside e2e-runner-package-answers.test.ts (e.g. server/scripts/e2e-runner-job-questions.test.ts). Built red, green, refactor. Focused tests (the new test plus e2e-runner.test.ts, e2e-runner-package-answers.test.ts, e2e-runner-package.test.ts, e2e-runner-failures.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR161. Traces to: FR161, AC159, FR144, FR137, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzo.md — RECORDED; 3 of 9 files attributed, 1 edge; 2 claim mismatches (claimed C16 has no files in change set; server/scripts/ e2e runner observed but not claimed)

### Acceptance Criteria

- [x] **M63zzo-AC1**: With a stub server, a job waiting for answers with two questions, the first having its suggested option second and the second having no suggested option, gets exactly one POST /v1/jobs/<id>/answers with { answers: [{ question: 0, option: 1 }, { question: 1, option: 0 }] }; a second read of the same waiting round posts nothing more; the run goes on to the job's approval and sign-off and passes (AC159 (a), (b), FR161 (1)).
- [x] **M63zzo-AC2**: In that run the runner log has a line per answered question naming the job, the question and the option picked, and report.md has a "Job questions" section listing them; a run with no job questions has "- none" there (AC159 (c), FR161 (2)).
- [x] **M63zzo-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line (library_step and task_question still fail with "... which the runner does not answer"); server typecheck (`cd server && bun run typecheck`) and the focused tests (the new test, e2e-runner.test.ts, e2e-runner-package-answers.test.ts, e2e-runner-package.test.ts, e2e-runner-failures.test.ts, in one foreground group) pass with counts recorded (AC159 (d), FR161 (3)).

### Baseline

6a057a03f8df292fec0271d32e869ba5472d641d on m63zzo-runner-answers-job-questions

### Evidence

- T0 (Cheap haiku, attempt 1, PASS; commit 3bc442b3): M63zzk detail archived to .harness/archive/M63zzk.md, cmp exit 0 against 6a057a03 lines 2940-3004; .harness/evidence/M63zzo-T0-verifier.log.
- T1 (Mid sonnet, attempt 3, PASS, routed ORDINARY_IMPLEMENTATION; commit e66c8baa): tendJob answers waiting_for "answers" via answerJobQuestions in server/scripts/e2e-runner.ts; new server/scripts/e2e-runner-job-questions.test.ts. Verifier: focused 5 files 36 pass 0 fail, tsc exit 0; red on baseline runner (scratch copy) 0 pass 2 fail, stop reason "job j1 is waiting for answers, which the runner does not answer"; .harness/evidence/M63zzo-T1-verifier.log, worker log .harness/evidence/M63zzo-T1-worker.log.
- M63zzo-AC1: e2e-runner-job-questions.test.ts case "M63zzo-AC1/AC2" asserts the one answers body [{question 0, option 1}, {question 1, option 0}], exactly one POST despite a stale repeat read, approve and sign-off seen, result.pass true.
- M63zzo-AC2: same case asserts runner.log lines per question and report.md "## Job questions" lines; second case asserts "## Job questions" then "- none".
- M63zzo-AC3: git diff 6a057a03 -- 'server/scripts/*.test.ts' empty (verifier); library_step/task_question "does not answer" expects unchanged and passing; typecheck exit 0; 36/0 over the five focused files.

### Validation

`cd server && bun test scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-failures.test.ts && bun run typecheck` -> exit 0, 36 pass 0 fail, tsc --noEmit exit 0 (verifier, .harness/evidence/M63zzo-T1-verifier.log). Note: server/scripts/e2e-runner-package.test.ts is untracked in the tree (pre-existing, not this milestone's) and is run from disk.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF (T1 sonnet), diff 6a057a03..3e250ba8; AC1-AC3 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; focused 5 files 36 pass 0 fail, typecheck clean; existing test files unchanged; no report written (PASS); log .harness/evidence/M63zzo-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 4 (FR137 step 4, job-model trial), run 2026-11-08T07-38-26-452Z-z6mkfx, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome.
- Not in this milestone (owner decision): a feature job skipping its own question step because the feature's question rounds already gathered the answers; it would change owner-visible behaviour and an existing test that expects a remade feature job to ask.
- M63zzn (TODO) is not built first; it is a reporting fix and does not block the loop.
- milestones.md is still about 3570 lines after archiving M63zzk; one settled milestone per phase is archived (precedent), the backlog remains.
- server/scripts/e2e-runner-package.test.ts is untracked (named in AC3, pre-existing, owner's tree); committing it is not this milestone's call.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
