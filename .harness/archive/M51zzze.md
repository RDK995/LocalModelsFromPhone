## M51zzze — A job's questions are asked one at a time with Back and a check page before Send, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR92 and AC90 (owner decision 2026-10-25 during the M52 phone redo at 07:19 (requirements Decisions, "During the M52 phone redo: job questions one at a time"), "Build it first, then test", settings button "No, leave it", after the last answer "Check page, then Send (Recommended)", write-up agreed "Yes, save it (Recommended)" including the OK to update existing mobile tests that assert only the old all-on-one-screen layout, agreed as FR92, AC89-AC90 with AC50 amended in requirements commit 9f112cf). Owner quote: "Rather than having all the questions in one screen I'd like to get them one by one and when you click an answer it moves to the next one but you have the option to go back if you change your mind"; screenshot .harness/evidence/M52/owner-session-2026-10-25-redo2/01-0719-job-questions-all-on-one-screen.png. On the Job screen (mobile/src/app/job/[id].tsx, with the step logic in a testable helper beside mobile/src/ui/jobsScreen.ts, as earlier FR89-FR91 work did), a job waiting for answers to FR66's questions shows one question at a time with "Question n of N"; tapping an option records it and moves to the next question; a typed answer is recorded and moves on through a Next button usable only while the box holds text; Back (from question 2 onward and on the check page) returns to the previous question with the earlier answer still shown, and answering again moves forward again; after the last question, even when there is only one, a check page lists every question with its answer, a Send button and a way back to change any answer. Nothing goes to the Mac before Send; Send submits all answers in one request, the same request and content today's screen sends for the same choices; a failed Send shows its error on the check page with the answers kept; unsent answers live only in the screen's memory, so leaving the screen or closing the app starts again at question 1. Scenario approval and the settings button are unchanged. Existing tests: the owner OK of 2026-10-25 (AC90) covers updating existing mobile tests that assert only the all-questions-on-one-screen layout, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused mobile tests for FR92; the full mobile suite runs once at the end (AC90; this milestone is the whole batch). Phone only (C1): no server or shared file changes, no live action, no restart; the read-only check that the bundle host serves the FR92 code is M52-AC1's readiness check before the phone session. Signals: none (C1, about 2-3 production files, 2-3 worker tasks, one outcome plus its batch-closing check). After it is DONE, M52 (AC50 amended) is next, redone from step 0 reusing m52-ts.

Owns: FR92. Traces to: FR92, AC89, AC90, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zzze.md — RECORDED: 4 of 7 files attributed, C1 observed, 2 edges; claim mismatches 1 (architecture.md does not list FR92 under C1 Realises)


### Acceptance Criteria

- [x] **M51zzze-AC1**: Mobile tests show that for a job with N questions (N of 2 or more) only question 1 is shown at first, with "Question 1 of N"; tapping an option records it and moves to the next question; typing an answer and tapping Next records it and moves on; and Next is not usable while the box is empty.
- [x] **M51zzze-AC2**: Mobile tests show Back, from question 2 onward and from the check page, returns to the previous question showing the earlier answer; answering again moves forward again; and a changed answer is the one sent.
- [x] **M51zzze-AC3**: Mobile tests show that after the last question a check page lists every question with its answer, a Send button and a way back to change any answer, including when the job has a single question; and that nothing is sent to the Mac before Send.
- [x] **M51zzze-AC4**: Mobile tests show Send submits all answers in one request with the same request and content today's screen sends for the same choices; a failed Send shows its error on the check page with the answers kept; unsent answers are held only in the screen's memory (nothing written to phone storage); and scenario approval and the settings button are unchanged.
- [x] **M51zzze-AC5**: End of batch for AC89 (AC90): `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <Baseline> HEAD -- server shared` is empty; every existing mobile test edited asserted only the all-questions-on-one-screen layout, and each such edit is listed by commit in requirements Decisions.

### Baseline

977368f1c27871cace36425c0b5b65599c15daeb on m51zzze-job-questions-one-at-a-time

### Evidence

- T1 (one question at a time: pure step helper mobile/src/ui/jobQuestionFlow.ts, mobile/src/app/job/[id].tsx rewired, new tests mobile/src/ui/jobQuestionFlow.test.ts and mobile/src/app-routing/jobQuestionFlow.structure.test.ts) - Mid (ORDINARY_IMPLEMENTATION: pure helper plus one screen block; screen oracle structural only). Attempt 3 Mid BLOCKED (packet design moved answerFromTap/answerFromText/submitAnswers into the helper, so existing jobsScreens.structure.test.ts:60 'uses every job action' - not an old-layout-only test - failed; worker reverted per the stop rule; no existing test edited) -> packet amended -> attempt 4 Top PASS; verifier 164/0 across 5 files + typecheck 0, files within allowed list. Commit 55c4d7d. Evidence .harness/evidence/M51zzze/T1-red.log, T1-green.log, T1-verifier.log.
- T2 (settings button unchanged test) - Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier 11/0 + typecheck 0, only added lines. Commit bebea07. Evidence .harness/evidence/M51zzze-T2-verifier.log.
- T3 (end of batch) - Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier reproduced. Commit 4451206. Evidence .harness/evidence/M51zzze/T3-full-mobile.log, T3-diff-checks.log, .harness/evidence/M51zzze-T3-verifier.log.
- M51zzze-AC1: mobile/src/ui/jobQuestionFlow.test.ts 'M51zzze-AC1 one question at a time': only question 1 first with 'Question 1 of N'; tap records + moves on; typed + Next records + moves on; Next unusable (nextEnabled false, flow unchanged) for empty/blank box. Screen: jobQuestionFlow.structure.test.ts binds Next disabled to nextEnabled, position/Next/Back testIDs, no all-questions map (commit 55c4d7d). Red T1-red.log, green T1-green.log; verifier .harness/evidence/M51zzze/T1-verifier.log.
- M51zzze-AC2: jobQuestionFlow.test.ts 'M51zzze-AC2 Back': Back from question 2 shows earlier tapped option selected; Back shows earlier typed text; Back from check page returns to last question with its answer; answering again moves forward and the changed answer is the one sent; typed replaces tap and vice versa (commit 55c4d7d).
- M51zzze-AC3: jobQuestionFlow.test.ts 'M51zzze-AC3 check page': lists every question with its answer after the last question; single-question job also reaches the check page; editAnswer way back changes any answer; fake answerJob called 0 times before Send, 1 after. Structure test: job-answers-check, job-answers-change-*, job-question-back, job-send-answers (commit 55c4d7d).
- M51zzze-AC4: jobQuestionFlow.test.ts: one request equal to an inline copy of the old handleSend loop (oldScreenAnswers) for mixed tap/typed/tap-then-typed choices; failed Send (ServerError invalid_answers) keeps answers + check page, sendError = describeError. Structure test: one submitAnswers(clientRef.current, job.id, answersToSend(...), ...) in the Send handler, no answerJob, setFlow(sendFailed(...)), error on check page in look.danger, no AsyncStorage/SecureStore/@/store//setItemAsync in screen or helper (memory only, reset on [id, questionKey]), scenario approval present (55c4d7d); 'M51zzze-AC4: leaves the settings button unchanged' - [id].tsx sets no header options and _layout job/[id] is title Job + headerShown true (commit bebea07, verifier .harness/evidence/M51zzze-T2-verifier.log).
- M51zzze-AC5: T3 (commit 4451206): mobile typecheck exit 0, full mobile bun test 1106 pass 0 fail 75 files exit 0 (.harness/evidence/M51zzze/T3-full-mobile.log, reproduced by verifier .harness/evidence/M51zzze-T3-verifier.log); git diff --stat 977368f1 -- server shared empty; git diff --diff-filter=M 977368f1 -- '*.test.ts' '*.test.tsx' empty: no existing mobile test edited (only two new test files), so no edit needed listing in requirements Decisions and the owner OK was not used (T3-diff-checks.log).

### Validation

- `cd mobile && bun test src/ui/jobQuestionFlow.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/screenLook.test.ts && bun run typecheck`
- AC5: `cd mobile && bun run typecheck && bun test` (full mobile suite, foreground); `git diff --stat 977368f1c27871cace36425c0b5b65599c15daeb HEAD -- server shared` (expect empty); `git diff --name-only --diff-filter=M 977368f1c27871cace36425c0b5b65599c15daeb -- '*.test.ts' '*.test.tsx'` (expect empty)

### Review

- Cycle 1: PASS (Top tier, opus reviewer — T1 attempt 4 was opus-routed; diff 977368f1..769e0b35; per-criterion AC1-AC5 PASS; findings 0/0/1 OPTIONAL; validation re-run: focused 165 pass/0 fail across 5 files, mobile typecheck 0, full mobile bun test 1106 pass/0 fail across 75 files, git diff 977368f1..HEAD -- server shared empty, no pre-existing test edited; log .harness/evidence/M51zzze-review.log).


### Review Cycles

0

### Follow-ups

- Review cycle 1 OPTIONAL: editing an answer from the check page returns to that question, but answering it then steps forward through later questions instead of straight back to the check page (later answers kept). FR92 only requires a way back; a 'return to check page' marker would save taps. Not implemented.
- Planned 2026-10-25 (after requirements commit 9f112cf). Size/shape: 5 criteria (run it); shape OK (the mobile app's own test suite over the Job screen's question flow, as M51zzza-M51zzzd; live proof on the iPhone is M52/AC50). Operational signals: none. Not split: one outcome (FR92) plus its batch-closing check (AC90), as M51zzzc paired FR91 with AC88.
- Ordering: Inserted after M51zzzd and before M52 on 2026-10-25 by the owner decision 2026-10-25 during the M52 phone redo at 07:19 (requirements Decisions, "During the M52 phone redo: job questions one at a time"), "Build it first, then test", settings button "No, leave it", after the last answer "Check page, then Send (Recommended)", write-up agreed "Yes, save it (Recommended)" including the OK to update existing mobile tests that assert only the old all-on-one-screen layout, agreed as FR92, AC89-AC90 with AC50 amended in requirements commit 9f112cf: the M52 phone redo #2 reached step 6 at 07:19 (steps 0-5 worked) and the owner asked for the job questions one at a time before finishing the session; precedent M51zzza-M51zzzc (inserted before M52 after the first 2026-10-25 session). M52 waits behind it and is then redone from step 0, reusing m52-ts; the job left waiting for answers at 07:19 is not used.
- Next button is dimmed with opacity 0.4 (look has no disabled-button colour; chat.tsx buttonDisabled pattern).
- A failed Send now shows its error only on the check page (job-answers-error), not also in job-action-error.
- Screen rendering and taps proven only structurally; live proof is M52's phone session (bundle host must serve the FR92 code: M52-AC1 readiness check).
- milestones.md is ~2115 lines but every settled milestone except the protected M51zzzd is already archived; it is long from ~160 archived stubs, not from detail.
