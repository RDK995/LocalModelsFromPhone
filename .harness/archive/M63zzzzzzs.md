## M63zzzzzzs — The phone shows a job's multiple-choice question with one button per option and sends the owner's answer

Status: DONE

### Outcome

FR256 (AC255). From the owner's manual test, note 2: job f8b81ce1 asked "Which Tailwind CSS version should be used for this scaffold?" with four options; the server stored `task_question` and has `POST /v1/jobs/{id}/task-question` {"choice": <index>} (server/src/http/jobRoutes.ts ~399, `answerTaskQuestion` in server/src/jobs/jobs.ts ~1672, built in M45), but the phone job page (mobile/src/app/job/[id].tsx, which renders only the package and library-step cards ~300) and the app server client (mobile/src/api/client.ts, no task-question call at planning) have nothing for it. Adds the question card (layout of the first tab of the agreed prototype https://claude.ai/artifact/S63sYjYEKRkqNpAhTaVvKA), a client call, the "Waiting for you: a question" label and error handling. Server behaviour unchanged. Size/shape at planning: 5 criteria; real entry point is the app server client call (method, path, body) and the job page render; no complexity signal (phone only, about 3-4 files: job page, client, jobs-list label helper, progress-log helper).

Owns: FR256. Traces to: FR256, AC255, FR71. Depends on: M63zzzzzzr.

### Architecture

C1, C2

### As-Built

.harness/as-built/M63zzzzzzs.md — RECORDED: C1, C2 observed (C4 context only); 7 of 127 files attributed; 2 edges; no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzzs-AC1**: A job that is `waiting_for_you` with `waiting_for` "task_question" and an undecided `task_question` shows a card with the task number, the question text, when it was asked, one button per option and a Send button disabled until an option is picked (FR256 (1)).
- [x] **M63zzzzzzs-AC2**: Send posts `{ "choice": <picked index> }` to `POST /v1/jobs/{id}/task-question` through the app server client with the same past-reply confirmation handling as the package card; the page then shows the job's new state and the progress log's `task_question_answered` line shows the picked option's text (FR256 (1), (2)).
- [x] **M63zzzzzzs-AC3**: A job waiting for a task question reads "Waiting for you: a question" in the jobs list and on its page (FR256 (3)).
- [x] **M63zzzzzzs-AC4**: A 409 (the job is no longer waiting) or 400 reply to Send shows the server's message and refreshes the job (FR256 (4)).
- [x] **M63zzzzzzs-AC5**: No server file changes from Baseline; existing test assertions unchanged; mobile typecheck passes and the focused tests pass with counts recorded (AC255).

### Baseline

07be303b4f8ad8f21745778016b3f0d4fa6894b2 on m63zzzzzzs-phone-task-question

### Evidence

Tasks (routing; every rung recorded):

```
T1 — client answerTaskQuestion, pendingTaskQuestion, label   Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS — d3b8e47d
T2 — job page task-question card, confirm, refresh on 409/400 Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — 0a1c0da3
                                                              (verifier flagged coverage only: page wiring checked by source read; orchestrator read the diff, accepted; gap closed by T3)
T3 — structure tests for confirm flow, failure refresh, reset Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS — 9e7407e7
```

- M63zzzzzzs-AC1: T2 card in mobile/src/app/job/[id].tsx guarded by pendingTaskQuestion; T1 jobsScreen.test.ts pendingTaskQuestion tests; T2/T3 jobsScreens.structure.test.ts (testIDs, Send disabled until picked, reset on new question) — .harness/evidence/M63zzzzzzs-T2-verifier.log, -T3-verifier.log
- M63zzzzzzs-AC2: T1 client.test.ts answerTaskQuestion POST /v1/jobs/j1/task-question {choice} / {choice, confirm:true}; jobsScreen.test.ts needsConfirm mapping; jobProgress.test.ts answered line shows option text; T3 structure: Send via runConfirmable (same confirm retry as package Allow) — .harness/evidence/M63zzzzzzs-T1-verifier.log, -T3-verifier.log
- M63zzzzzzs-AC3: T1 jobsScreen.test.ts toJobRows/toJobView give "Waiting for you: a question" for waiting_for task_question — .harness/evidence/M63zzzzzzs-T1-verifier.log
- M63zzzzzzs-AC4: T2 jobsScreen.test.ts sendTaskAnswer 409 wrong_state / 400 invalid_request give the server's message and the reloaded job; T3 structure: failure sets error and job — .harness/evidence/M63zzzzzzs-T2-verifier.log, -T3-verifier.log
- M63zzzzzzs-AC5: server/shared diff from Baseline empty; 0 removed lines in *.test.ts diff; typecheck exit 0; focused 214 pass 0 fail — .harness/evidence/M63zzzzzzs-validation.log

### Validation

- `cd mobile && bun test src/api/client.test.ts src/ui/jobsScreen.test.ts src/ui/jobProgress.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts && bun run typecheck` — at 9e7407e7: 214 pass, 0 fail, 1260 expect() across 5 files; tsc exit 0 (.harness/evidence/M63zzzzzzs-validation.log)
- `git diff --stat 07be303b HEAD -- server shared` — empty

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_TASK_IN_DIFF: T2 Mid; T1, T3 Cheap), diff 07be303b..b50ea706, scope whole milestone. Per criterion AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS, AC5 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran 5 focused mobile test files 214/0, mobile tsc --noEmit exit 0, full mobile suite 1653/0 (155 files); server/shared diff since Baseline empty; no test lines removed; server suite not run (server unchanged). Page card covered by source-structure tests plus helper unit tests, no rendered-screen test.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-19 from the owner's manual test (FR256). 5 criteria; no complexity signals.
- An option that means stopping the job behaves as the server already handles it (FR256 (2), M63zzzzzzh); nothing new on the phone for it.
- Archiving at pickup: milestones.md 5001 lines; M63zzzzzzq detail moved verbatim to .harness/archive/M63zzzzzzq.md (5001 -> 4943, 58 lines = 70 - 12 stub). Stays above 400: older entries are stubs; M63zzzzzzr is most recently settled, M64 BLOCKED.
- The card is checked by source-text structure tests (the page's existing pattern) plus unit tests of its helpers; no rendered-screen test.
- Asked time on the card uses formatUpdatedAt from mobile/src/ui/conversationList.ts.
