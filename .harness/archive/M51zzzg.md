## M51zzzg — On a clarifying or running job, tapping the state line opens a progress pop-up with plain-sentence commentary and the AI's live words

Status: DONE

### Outcome

FR93, plus FR94's phone window (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "While in clarifying I'd like it be a clickable button that you opens a pop up that is very chatty giving you the latest progress" / "When running this should also be clickable with the chatty pop up". On the Job screen (mobile/src/app/job/[id].tsx, with the logic in a testable helper beside mobile/src/ui/jobsScreen.ts, as FR89-FR92 work did), while the job is clarifying or running the state line is a button; tapping it opens a pop-up that can be closed. Its top part is a read-only running commentary in plain sentences, newest first, built by code (no model call) from what GET /v1/jobs/{id} already returns (events, stage and task changes, each check command with its result, questions asked, proposals, package and library-step requests, retries and send-backs). Its lower part is the live window: it shows the words from M51zzzf's live route as they arrive and, between calls or before the first, says in plain words that the AI is not writing right now and what the job is doing (for example running checks). While open it updates within about 2 seconds of a change on the Mac. Other states keep today's state line. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone (C1, C2) plus any shared type the phone needs (shared/api.ts); no job-engine change. Signals: none (C1/C2, about 3-4 production files, 3 worker tasks, one outcome).

Owns: FR93. Traces to: FR93, FR94, FR76, AC91, AC92.

### Architecture

C1, C2

### As-Built

.harness/as-built/M51zzzg.md — RECORDED: 11 of 14 files attributed (3 untracked pre-existing root entries unmapped), C1 + C2 observed, C4 test file only, shared/api.ts as unnumbered shared types, 5 edges; claim mismatches 2 (C4 test file unclaimed; shared/api.ts not a numbered component)

### Acceptance Criteria

- [x] **M51zzzg-AC1**: Mobile tests show the state line is a button only while the job is clarifying or running, opens the pop-up and closes it, and that every other state keeps today's state line.
- [x] **M51zzzg-AC2**: Mobile tests show the commentary, built from a fixture job record (events, stage and task, checks with their results, questions, a retry), lists plain sentences newest first, is read-only and makes no model call; a server or shared test shows GET /v1/jobs/{id} serves every field the commentary reads.
- [x] **M51zzzg-AC3**: A mobile test with a fake clock shows a change in the job (and in the live words) reaches an open pop-up within about 2 seconds.
- [x] **M51zzzg-AC4**: Mobile tests show the live window appends arriving words from the live route, keeps the last call's words between calls, and shows the between-calls wording naming what the job is doing, including before the first call.

### Baseline

4f90ba3ab348adbc7a62b3f786b29fbf2cb68570 on m51zzzg-job-progress-popup

### Evidence

- T1 (pure helper mobile/src/ui/jobProgress.ts: progressButtonShown, jobCommentary newest first over events (~70 kinds, unknown-kind fallback), checks, stage/task, questions, proposals, package/library-step requests and refusals, task question, task splits, locked-check send-backs, decisions; JobView widened with optional events/task_splits/locked_check_send_backs/decisions in shared/api.ts; new mobile/src/ui/jobProgress.test.ts, server/src/http/jobsProgressFields.test.ts) - Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; verifier: packet command exit 0, mobile 65/0, server 2/0, both tsc 0; no tracked test changed. Commit 51e9509f. Evidence .harness/evidence/M51zzzg-T1-worker.log, .harness/evidence/M51zzzg-T1-verifier.log.
- T2 (APIClient.getJobLive in mobile/src/api/client.ts; new mobile/src/ui/jobLiveWindow.ts: EMPTY_LIVE_WINDOW, nextLiveWindow, liveWindowNote, createLiveWordsPoller; new mobile/src/ui/jobLiveWindow.test.ts) - Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; verifier: packet command exit 0, 70 pass / 0 fail, tsc 0; no tracked test changed. Commit 888c6e6a. Evidence .harness/evidence/M51zzzg-T2-worker.log, .harness/evidence/M51zzzg-T2-verifier.log.
- T3 (Job screen mobile/src/app/job/[id].tsx: state line in TouchableOpacity testID job-state-button only under progressButtonShown, Modal job-progress-popup with Close, read-only commentary ScrollView, live window with between-calls note, live-words poller only while open and stopped in cleanup; new mobile/src/ui/jobProgressPopup.ts + .test.ts, mobile/src/app-routing/jobProgressPopup.structure.test.ts) - Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; verifier: 8 focused files 126 pass / 0 fail, typecheck 0; `bun run lint` exit 1 with 50 pre-existing doublequote errors in 12 unchanged files, identical at baseline 4f90ba3a (verifier ran it in a baseline worktree); eslint on all 9 files this milestone added or changed exit 0. Orchestrator judged the lint exit pre-existing and not a task failure. No tracked test changed. Commit 882a91a6. Evidence .harness/evidence/M51zzzg-T3-verifier.log.
- M51zzzg-AC1: mobile/src/ui/jobProgress.test.ts 'M51zzzg-AC1: the state line is a button only while clarifying or running' (all 11 states); mobile/src/ui/jobProgressPopup.test.ts (openProgressPopup / progressPopupStillOpen / closeProgressPopup over all 11 states, open->close, clarifying->waiting_for_you closes); mobile/src/app-routing/jobProgressPopup.structure.test.ts (button only under progressButtonShown, job-state Text kept, Modal + Close test ids, commentary has no TextInput).
- M51zzzg-AC2: jobProgress.test.ts 'plain sentences, newest first, with exact texts' (fixture with events incl. unknown kind, stage+current_task+plan, checks pass and fail, questions, a retry), 'reading the commentary leaves the job unchanged' (structuredClone deep-equal), 'no model call, no network, no client in the source', older record without optional fields; server/src/http/jobsProgressFields.test.ts 'M51zzzg-AC2: GET /v1/jobs/{id} has every field the commentary reads'.
- M51zzzg-AC3: mobile/src/ui/jobLiveWindow.test.ts 'M51zzzg-AC3: a change in the job and in the live words reaches an open pop-up within 2000 ms (fake clock)' (job poller + live-words poller on a manual clock; new commentary line and new words arrive by 2000 ms; no loads after stop).
- M51zzzg-AC4: jobLiveWindow.test.ts AC4 cases: arriving words appended while writing; last call's words kept between calls (also kept on an empty between-calls answer) with a note naming the stage; before the first call the note says the AI hasn't started writing yet and names what the job is doing (clarifying: getting your questions ready; working: task 2 of 3); getJobLive calls GET /v1/jobs/a%20b/live with the bearer token.

### Validation

- Focused mobile: `cd mobile && bun test src/ui/jobProgressPopup.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/screenLook.test.ts src/ui/jobQuestionFlow.test.ts src/ui/jobProgress.test.ts src/ui/jobLiveWindow.test.ts src/ui/jobsScreen.test.ts && bun run typecheck`
- Focused server: `cd server && bun test src/http/jobsProgressFields.test.ts src/http/jobsLiveRoute.test.ts src/http/jobs.test.ts && bun run typecheck` (shared/api.ts widened)
- Lint on changed files: `cd mobile && bunx eslint 'src/app/job/[id].tsx' src/ui/jobProgress.ts src/ui/jobProgress.test.ts src/ui/jobLiveWindow.ts src/ui/jobLiveWindow.test.ts src/ui/jobProgressPopup.ts src/ui/jobProgressPopup.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/api/client.ts` (whole-project `bun run lint` fails identically at baseline: 50 pre-existing doublequote errors)
- No existing test edited: `git diff --name-only --diff-filter=M 4f90ba3ab348adbc7a62b3f786b29fbf2cb68570 HEAD -- '*.test.ts'` (expect empty); no job-engine change: `git diff --stat 4f90ba3ab348adbc7a62b3f786b29fbf2cb68570 HEAD -- server/src/jobs` (expect empty)
- Full server and mobile suites: not per milestone (owner rule 2026-10-18); once at batch end, M51zzzl (AC96).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer — highest task tier Mid: T1-T3 sonnet; diff 4f90ba3a..a7e83b1a; per-criterion AC1-AC4 PASS; findings 0/0/0; validation re-run: focused mobile 9 files 185/0, mobile typecheck 0, focused server 14/0, server typecheck 0, no existing *.test.ts modified, server/src/jobs unchanged; eslint on changed files not re-run by reviewer).

### Review Cycles

0

### Follow-ups

- Planned 2026-10-25 (after requirements commit 2428c7f). Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over the Job screen, as M51zzza-M51zzze; live proof on the iPhone is M52/AC50). Operational signals: none. Depends on M51zzzf's live route.
- The edge 'a job is deleted while its pop-up is open' needs FR96 and belongs to M51zzzj.
- Ordering: Inserted after M51zzze and before M52 on 2026-10-25 by the owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f: the M52 redo #3 passed steps 0-6 and job 763cdd49 reached sign-off; the owner asked for five changes and chose to build them before one more phone run. Precedent M51zzza-M51zzzc and M51zzze (inserted before M52 after earlier 2026-10-25 sessions). Batch order M51zzzf (FR94 server) -> M51zzzg (FR93 pop-up + FR94 phone window) -> M51zzzh (FR95) -> M51zzzi (FR96 server) -> M51zzzj (FR96 phone) -> M51zzzk (FR97 server) -> M51zzzl (FR97 phone + AC96 end of batch) -> M52, ordered by integration risk: the job engine first.
- Mobile `bun run lint` already fails at baseline 4f90ba3a with 50 'Strings must use doublequote' errors in 12 existing test files (app-routing/*.structure.test.ts, appConfig.test.ts, chat/codingChat.test.ts, modeFlipStream.test.ts, webQuietSession.test.ts, ui/brandLogo.test.ts, ui/projectsScreen.test.ts); fixing them edits existing tests (needs owner OK); not this milestone's scope.
- Commentary cosmetics (verifier observations): the retry sentence repeats the task number ('Trying the task again: task 2: retried ...'); event details (e.g. check_failed's first output line) are shown as recorded and may contain underscores; the between-calls note reads 'The job is final checks.' (lowercased stage label). Wording polish could come from the owner's phone test (M52).
- JobView.locked_check_send_backs is typed with the full server shape (output, worker_reason, replaced_files, discarded_commits) to agree with the existing LockedCheckSendBackView in jobsScreen.ts.
- Live reset on id change and 'failed live load keeps last words' are in code ([id].tsx) and covered only by structure/source reading, not a behaviour test.
