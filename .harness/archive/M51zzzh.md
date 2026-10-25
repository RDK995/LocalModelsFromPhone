## M51zzzh — On the scenario check step, the "What should change?" box sits above Approve and Reject

Status: DONE

### Outcome

FR95 (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "What should I change should be above approve and reject." On the "Check these scenarios" step of the Job screen (mobile/src/app/job/[id].tsx, Approve :439, box :453, Reject :467 today) the box is placed above the Approve and Reject buttons; behaviour is unchanged and FR86's keyboard rule applies. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone only (C1): no server or shared change. Signals: none (one file, 1-2 worker tasks).

Owns: FR95. Traces to: FR95, FR86, AC93.

### Architecture

C1

### As-Built

.harness/as-built/M51zzzh.md — RECORDED: 2 of 2 files attributed, C1 (C2 as pre-existing context only), 1 edge; claim mismatches NONE (path note: Job screen at mobile/src/app/ vs C1 Location mobile/app/)

### Acceptance Criteria

- [x] **M51zzzh-AC1**: A mobile test shows that on the scenario step the "What should change?" box comes before both Approve and Reject, inside the screen's keyboard-avoiding layout (FR86).
- [x] **M51zzzh-AC2**: Mobile tests show Approve and Reject send the same requests as before (Reject with the box's text), and that the sign-off step's layout is unchanged by this milestone.

### Baseline

0112d0b25786926ec5916c1d7af2ec2dfa715f16 on m51zzzh-change-box-above-approve

### Evidence

- T1 (mobile/src/app/job/[id].tsx: TextInput job-reject-note moved above job-approve and job-reject, onPress unchanged; ScrollView wrapped in one KeyboardAvoidingView with keyboardVerticalOffset={headerHeight} via useHeaderHeight, keyboardShouldPersistTaps="handled", keyboardDismissMode="on-drag"; new mobile/src/app-routing/changeBoxPosition.structure.test.ts, 5 tests) - Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; verifier: packet command exit 0, 108 pass 0 fail, tsc 0, eslint 0 on both files; files allowed; no tracked test changed; sign-off slice identical to baseline; commit e4951926. Artifacts .harness/evidence/M51zzzh-T1-worker.log, .harness/evidence/M51zzzh-T1-verifier.log.
- M51zzzh-AC1: changeBoxPosition.structure.test.ts 'M51zzzh-AC1: the change box comes before both Approve and Reject', 'M51zzzh-AC1: the box and buttons sit inside the one keyboard-avoiding layout (FR86)'.
- M51zzzh-AC2: changeBoxPosition.structure.test.ts 'M51zzzh-AC2: Approve and Reject call the same helpers; Reject sends the box's text', 'M51zzzh-AC2: approve and reject helpers send the same requests', 'M51zzzh-AC2: the sign-off step is unchanged'.

### Validation

- Focused mobile: `cd mobile && bun test src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/ui/screenLook.test.ts src/ui/jobsScreen.test.ts && bun run typecheck`
- Lint on changed files: `cd mobile && bunx eslint --max-warnings 0 'src/app/job/[id].tsx' src/app-routing/changeBoxPosition.structure.test.ts` (whole-project `bun run lint` fails identically at baseline: pre-existing doublequote errors in old tests)
- No existing test edited: `git diff --name-only --diff-filter=M 0112d0b25786926ec5916c1d7af2ec2dfa715f16 HEAD -- '*.test.ts'` (expect empty); phone only: `git diff --name-only 0112d0b25786926ec5916c1d7af2ec2dfa715f16 HEAD -- server shared` (expect empty)
- Full server and mobile suites: not per milestone (owner rule 2026-10-18); once at batch end, M51zzzl (AC96).

### Review

- Cycle 1: PASS (Mid tier, sonnet reviewer — highest task tier Mid: T1 sonnet; diff 0112d0b2..85bf28da; per-criterion AC1-AC2 PASS; findings 0/0/0; validation re-run: bun test src/app-routing src/ui 835/0, src/app-routing 68/0, tsc --noEmit clean, eslint on changed files clean; no existing test edited).

### Review Cycles

0

### Follow-ups

- Formatting: mobile/src/app/job/[id].tsx is not prettier-clean at baseline 0112d0b or after T1 (T1 left the ScrollView children un-re-indented inside the new KeyboardAvoidingView to keep the diff small); prettier is not a project gate (eslint is, and passes). Owner may want a whole-file format pass later.
- State file: milestones.md still ~2330 lines after archiving M51zzzf; every other settled milestone is already archived down to heading + outcome, so the remaining length is outcome text. Shortening further needs a template-level decision (e.g. archiving outcomes too).
- Planned 2026-10-25 (after requirements commit 2428c7f). Size/shape: 2 criteria (run it, small); shape OK (mobile test suite over the Job screen; live proof is M52/AC50). Operational signals: none. Kept apart from M51zzzg as an independent outcome.
- Ordering: Inserted after M51zzze and before M52 on 2026-10-25 by the owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f: the M52 redo #3 passed steps 0-6 and job 763cdd49 reached sign-off; the owner asked for five changes and chose to build them before one more phone run. Precedent M51zzza-M51zzzc and M51zzze (inserted before M52 after earlier 2026-10-25 sessions). Batch order M51zzzf (FR94 server) -> M51zzzg (FR93 pop-up + FR94 phone window) -> M51zzzh (FR95) -> M51zzzi (FR96 server) -> M51zzzj (FR96 phone) -> M51zzzk (FR97 server) -> M51zzzl (FR97 phone + AC96 end of batch) -> M52, ordered by integration risk: the job engine first.
