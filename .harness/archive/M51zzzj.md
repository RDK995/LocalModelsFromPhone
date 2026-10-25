## M51zzzj — On the phone, a not-started or dead job has a Delete button with a confirmation, and the Jobs screen deletes all dead jobs shown after one confirmation

Status: DONE

### Outcome

FR96, phone half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). The Job screen has a Delete button with a confirmation for the seven deletable states; for a not-started job it replaces today's Cancel (mobile/src/app/job/[id].tsx :694-700). The Jobs screen (mobile/src/app/jobs.tsx, logic in mobile/src/ui/jobsScreen.ts) has "Delete all dead jobs": after one confirmation it deletes every dead job shown under the current filter (FR90) through M51zzzi's route and reports how many, or says there are none and deletes nothing. Deleted jobs disappear from the list and filters; opening a deleted job's id (old link or notification) says it was deleted; a job deleted while its progress pop-up is open closes the pop-up and says the job is gone. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone (C1, C2): no server change. Signals: none (C1/C2, about 3-4 production files, 2-3 worker tasks, one outcome).

Owns: none owned. Traces to: FR96, FR90, FR93, AC94.

### Architecture

C1, C2

### As-Built

.harness/as-built/M51zzzj.md — RECORDED: 10 of 13 files attributed (3 unattributed are the owner's untracked reports/research_notes), C1, C2, 2 edges; claim mismatches NONE (notes: C1 screens under mobile/src/app/ not mobile/app/; FR96 not in C1/C2 Realises lines)

### Acceptance Criteria

- [x] **M51zzzj-AC1**: Mobile tests show the Job screen offers Delete with a confirmation for each of the seven deletable states and not for the other four, that it replaces Cancel on a not-started job, and that confirming sends one delete request while declining sends none.
- [x] **M51zzzj-AC2**: Mobile tests show "Delete all dead jobs" on the Jobs screen asks one confirmation, sends one request carrying the current project filter (none on "All"), reports the returned count, and says there are none when the count is 0.
- [x] **M51zzzj-AC3**: Mobile tests show deleted jobs disappear from the Jobs list and its project filter after a delete, that opening a deleted job's id shows that it was deleted, and that an open progress pop-up closes and says the job is gone when its job is deleted.

### Baseline

13c60c071fd46206f0b3362c764a18f5c5722ccd on m51zzzj-delete-jobs-phone

### Evidence

- M51zzzj-T1 (client deleteJob/deleteDeadJobs + mobile/src/ui/jobDelete.ts + confirmAlert.ts, logic tests for AC1-AC3): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier re-ran packet command exit 0 (24/0, typecheck, eslint) - .harness/evidence/M51zzzj-T1-verifier.log; commit 1f4fe015. Worker deviation: a wrong_state refusal shows the server's reason rather than describeError's fixed sentence (FR96 'refused with a reason').
- M51zzzj-T2 (Job screen: Delete replaces Cancel, confirmation via confirmDeleteJob/askWithAlert, deleted-job view, pop-up closes; new mobile/src/app-routing/jobDelete.structure.test.ts): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier re-ran packet command exit 0 (131/0, typecheck, eslint) - .harness/evidence/M51zzzj-T2-verifier.log; commit a9fdde08. Existing-test edit under the FR93-FR97 standing OK: jobsScreens.structure.test.ts "uses every job action" canCancel -> canDelete, + confirmDeleteJob (listed in requirements Decisions).
- M51zzzj-T3 (Jobs screen: "Delete all dead jobs" via confirmDeleteDead(ask, clientRef.current, filter), deleted ids leave the list via withoutJobs; new mobile/src/app-routing/jobsDeleteDead.structure.test.ts): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier re-ran packet command exit 0 (117/0, typecheck, eslint) - .harness/evidence/M51zzzj-T3-verifier.log; commit 9a5dfc9d. No existing test edited.
- Criteria map (for the reviewer to confirm): AC1 - jobDelete.test.ts (T1) + jobDelete.structure.test.ts "M51zzzj-AC1" tests; AC2 - jobDelete.test.ts "M51zzzj-AC2" + jobsDeleteDead.structure.test.ts; AC3 - jobDelete.test.ts "M51zzzj-AC3" + jobDelete.structure.test.ts / jobsDeleteDead.structure.test.ts "M51zzzj-AC3".

### Validation

Reviewer to run once (focused subset; full suites at M51zzzl per AC96):
`cd mobile && bun test src/ui/jobDelete.test.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsDeleteDead.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/api/client.test.ts src/api/clientJobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 "src/app/job/[id].tsx" src/app/jobs.tsx src/ui/jobDelete.ts src/ui/confirmAlert.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsDeleteDead.structure.test.ts`

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_TIER_MID; diff 13c60c07..211cce0c; per-criterion AC1-AC3 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report file).

### Review Cycles

0

### Follow-ups

- jobsScreens.structure.test.ts "uses every job action" keeps a "cancel" entry that now matches only unrelated Alert "Cancel" text in job/[id].tsx; removing it is an existing-test edit outside the replaced-behaviour OK unless the owner agrees.
- Job screen handleDelete reads render-time progressOpen (the poll path uses a ref); harmless while the Delete button sits outside the pop-up.
- Planned 2026-10-25 (after requirements commit 2428c7f). Size/shape: 3 criteria (run it); shape OK (mobile test suite over the Job and Jobs screens; live proof is M52/AC50). Operational signals: none. Depends on M51zzzi's routes and M51zzzg's pop-up.
- Ordering: Inserted after M51zzze and before M52 on 2026-10-25 by the owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f: the M52 redo #3 passed steps 0-6 and job 763cdd49 reached sign-off; the owner asked for five changes and chose to build them before one more phone run. Precedent M51zzza-M51zzzc and M51zzze (inserted before M52 after earlier 2026-10-25 sessions). Batch order M51zzzf (FR94 server) -> M51zzzg (FR93 pop-up + FR94 phone window) -> M51zzzh (FR95) -> M51zzzi (FR96 server) -> M51zzzj (FR96 phone) -> M51zzzk (FR97 server) -> M51zzzl (FR97 phone + AC96 end of batch) -> M52, ordered by integration risk: the job engine first.
