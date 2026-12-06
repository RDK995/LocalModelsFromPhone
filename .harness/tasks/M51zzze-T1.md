TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: a small pure step/answer state helper plus rewiring one React Native screen's question block; the screen half's oracle is structural only (job/[id].tsx is not bun-importable), so the helper must carry the behaviour.

Goal:
On the Ken Code Job screen, a job waiting for answers to its questions shows ONE question at a time instead of all of them on one screen (FR92). Build the step logic as a pure, tested helper and wire the screen to it. Owner's words: "Rather than having all the questions in one screen I'd like to get them one by one and when you click an answer it moves to the next one but you have the option to go back if you change your mind."

Relevant Requirements (verbatim, .harness/requirements.md 935-948):
[FR92] When a job is waiting for answers to FR66's questions, the Job screen shows one question at a time with "Question n of N". Tapping an option records it and moves to the next question. The owner may instead type an answer; a Next button, usable only while the box holds text, records the typed answer and moves on. A Back control (from question 2 onward and on the check page) returns to the previous question with the earlier answer still shown; answering again moves forward again. After the last question a check page lists every question with its answer, a Send button and a way back to change any answer; this applies even when there is only one question. Nothing is sent to the Mac before Send; Send submits all answers in one request, the same request and content today's screen sends. Answers not yet sent are not kept on the phone: leaving the screen or closing the app starts again at question 1. If Send fails, the error is shown on the check page and the answers stay. Scenario approval and the settings button are unchanged. Phone only; no server change.

Acceptance Criteria (verbatim; name tests with these ids):
- M51zzze-AC1: Mobile tests show that for a job with N questions (N of 2 or more) only question 1 is shown at first, with "Question 1 of N"; tapping an option records it and moves to the next question; typing an answer and tapping Next records it and moves on; and Next is not usable while the box is empty.
- M51zzze-AC2: Mobile tests show Back, from question 2 onward and from the check page, returns to the previous question showing the earlier answer; answering again moves forward again; and a changed answer is the one sent.
- M51zzze-AC3: Mobile tests show that after the last question a check page lists every question with its answer, a Send button and a way back to change any answer, including when the job has a single question; and that nothing is sent to the Mac before Send.
- M51zzze-AC4: Mobile tests show Send submits all answers in one request with the same request and content today's screen sends for the same choices; a failed Send shows its error on the check page with the answers kept; unsent answers are held only in the screen's memory (nothing written to phone storage); and scenario approval and the settings button are unchanged.

Design (follow it; small deviations are fine if you say why):
1. NEW pure helper `mobile/src/ui/jobQuestionFlow.ts` (no React, no storage imports). Suggested shape:
   - `interface QuestionFlow { step: number; taps: Record<number, JobAnswerInput>; typed: Record<number, string>; sendError: string | null }` where `step` 0..N-1 is a question position in the `PendingQuestion[]` list (from `pendingQuestions` in mobile/src/ui/jobsScreen.ts) and `step === N` is the check page.
   - `startQuestionFlow(): QuestionFlow` (step 0, empty answers, no error).
   - `questionFlowView(questions, flow)` returning either `{ kind: "question", question, position: "Question n of N", options with selected flag, typed text, canBack (step >= 1), nextEnabled (typed box trimmed non-empty) }` or `{ kind: "check", rows: [{ position, questionText, answerLabel, step }], canBack: true, sendError }`. For a tapped answer `answerLabel` is the option label (keep the existing " (suggested)" convention optional; a plain label is fine); for a typed answer it is the trimmed text.
   - `tapOption(questions, flow, optionIndex)`: records `answerFromTap(q.index, optionIndex)`, clears that question's typed text, step+1 (to the check page after the last question). Clears sendError.
   - `typeAnswer(flow, questionIndex, text)`: updates typed text only (no step change).
   - `nextFromTyped(questions, flow)`: if `answerFromText(q.index, typed)` is null -> returns flow unchanged (Next unusable); else records it (typed wins, drop that question's tap) and step+1.
   - `backQuestion(flow)`: step-1 (not below 0); answers untouched, so the earlier answer is still shown (tap -> option selected; typed -> box holds the text).
   - `editAnswer(flow, step)`: from the check page jump to that question (the "way back to change any answer").
   - `answersToSend(questions, flow): JobAnswerInput[]` — EXACTLY the loop today's screen uses in `handleSend` (mobile/src/app/job/[id].tsx:219-224): for each q in order, `answerFromText(q.index, typed[q.index] ?? "") ?? taps[q.index]`, pushed if present. A pure function so a test can show it gives the same list as the old loop for the same choices.
   - `sendQuestionFlow(client: Pick<APIClient,"answerJob">, jobId, questions, flow): Promise<{ result: Result<{job: JobView}>; flow: QuestionFlow }>` — calls `submitAnswers(client, jobId, answersToSend(questions, flow), questions.map(q => q.index))` from jobsScreen.ts (one call, unchanged); on failure returns the SAME answers with `sendError` = the message and step left on the check page; on success returns `startQuestionFlow()`.
   Only `sendQuestionFlow` touches the client; nothing else may.
2. Wire `mobile/src/app/job/[id].tsx`:
   - Replace the `taps`/`typed` useState pair with one `useState<QuestionFlow>(startQuestionFlow())` (memory only). Reset it to `startQuestionFlow()` when the job id changes or when the set of pending question indexes changes (e.g. a `useEffect` keyed on `id` and `questions.map(q=>q.index).join(",")`) so a fresh screen / new set starts at question 1. Hooks must stay before the early `if (job === null) return` (rules of hooks) — compute the key from `job` safely there.
   - Replace the `questions.map(...)` block and the separate Send button (lines ~268-324) with a block rendered from `questionFlowView`: question mode shows the "Question n of N" text (testID `job-question-position`), the question text, option buttons (keep testIDs `job-option-${q.index}-${o.index}`), the typed box (keep `job-answer-input-${q.index}`), a Next button (testID `job-answer-next`, `disabled={!view.nextEnabled}` and visibly dimmed via look colours), and Back when `canBack` (testID `job-question-back`). Check mode (testID `job-answers-check`) lists each row (position, question, answer, tappable to change: testID `job-answers-change-${row.step}`), Back (`job-question-back`), the error text when `sendError` is set (look.danger), and Send (keep testID `job-send-answers`, label "Send") calling `sendQuestionFlow` then `apply(result)` for success and `setFlow(next)`.
   - Keep importing/using `pendingQuestions`, `answerFromTap`, `answerFromText`, `submitAnswers` names in the screen file or have them reachable: the existing structure test mobile/src/app-routing/jobsScreens.structure.test.ts:43-58 checks that [id].tsx source INCLUDES the strings "pendingQuestions", "answerFromTap", "answerFromText", "submitAnswers". The simplest honest way: keep `pendingQuestions` used in the screen, and import/re-export nothing artificial — if the other three names would no longer appear naturally, it is acceptable for the screen to call the helper and mention them only if they are genuinely used. If that existing test cannot pass without a fake usage, STOP and return BLOCKED (do not add dead code to satisfy it, and do not edit it yourself) — see Constraints.
   - Use only colours from `look` (mobile/src/ui/screenLook.test.ts forbids named colours/hex in screens). Leave scenario approval (`proposal` block), settings button, and every other block untouched.
3. Tests — NEW files:
   a. `mobile/src/ui/jobQuestionFlow.test.ts` (bun:test, style of mobile/src/ui/jobsScreen.test.ts; build a JobView with the same `job(...)` helper pattern or a local one): cover AC1-AC4 behaviour through the helper: start shows Question 1 of 3 only; tap moves to 2; typed+Next moves on; Next with empty/blank box leaves flow unchanged and nextEnabled false; Back from question 2 and from the check page shows the earlier tapped option selected / typed text present; re-answering moves forward and the changed answer is what answersToSend returns; single-question job goes to the check page after one answer and lists it; the check page lists every question with its answer; a fake client's `answerJob` call count is 0 through every step before send and exactly 1 after `sendQuestionFlow` with args `[jobId, <answers>]`; answersToSend equals a verbatim copy of today's handleSend loop (inline it in the test as `oldScreenAnswers`) for the same choices (mixed tap/typed, including a tap then typed override); a failed send (fake throws `new ServerError("invalid_answers")` from "@/api/client") keeps the answers and step on the check page and view shows `sendError` = describeError(...) message.
   b. `mobile/src/app-routing/jobQuestionFlow.structure.test.ts` (read-source style as mobile/src/app-routing/jobsScreens.structure.test.ts): [id].tsx imports and uses `startQuestionFlow`, `questionFlowView`, `tapOption`, `nextFromTyped`, `backQuestion`, `sendQuestionFlow`; has testIDs `job-question-position`, `job-answer-next`, `job-question-back`, `job-answers-check`, `job-send-answers`; the Next button is `disabled` bound to `nextEnabled`; no `questions.map(` rendering all questions at once remains; neither [id].tsx nor jobQuestionFlow.ts imports AsyncStorage / SecureStore / `@/store/` / `setItemAsync` (memory only); `answerJob` / `submitAnswers` are reached only through `sendQuestionFlow` in the screen (the Send handler); the scenario approval block (testIDs / "Check these scenarios") is still present.
4. Red -> Green: write both new test files FIRST, run them against the unchanged source and save the full output to `.harness/evidence/M51zzze/T1-red.log` (must show failures). Then implement and save the green run of the Tests command to `.harness/evidence/M51zzze/T1-green.log`.

Relevant Files:
- mobile/src/app/job/[id].tsx (state :69-70, handleSend :219-233, questions block :268-324)
- mobile/src/ui/jobsScreen.ts (Result type, PendingQuestion :163, pendingQuestions :169, answerFromTap :181, answerFromText :185, submitAnswers :194-204)
- mobile/src/ui/jobsScreen.test.ts (job() fixture helper, question tests :190-232)
- mobile/src/app-routing/jobsScreens.structure.test.ts, mobile/src/ui/screenLook.test.ts
- mobile/src/api/client.ts (ServerError), mobile/src/api/errorMessages.ts (describeError)

Files Allowed To Change:
- mobile/src/ui/jobQuestionFlow.ts (new)
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobQuestionFlow.test.ts (new)
- mobile/src/app-routing/jobQuestionFlow.structure.test.ts (new)
- .harness/evidence/M51zzze/T1-red.log, .harness/evidence/M51zzze/T1-green.log (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file. The owner's OK covers only editing existing tests that assert SOLELY the old all-questions-on-one-screen layout, and the orchestrator must record each such edit — so if an existing test fails, STOP, revert your source change, and return BLOCKED naming the file, the assertion, and whether it asserts only the old layout.
- Do not change mobile/src/ui/jobsScreen.ts (submitAnswers stays the single request path).
- No server/ or shared/ file changes. No live action, no network calls, no server or bundle-host restart. Never git stash, never commit (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobQuestionFlow.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/screenLook.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the red run and where its log is)
- Test result
- Unresolved issues

Packet amendment (orchestrator, before attempt 4; supersedes Design items 1 and 2 where they conflict):
- The existing test mobile/src/app-routing/jobsScreens.structure.test.ts:43-61 ("uses every job action") must keep passing UNCHANGED. It is not an old-layout-only test, so it is outside the owner's OK. Satisfy it by GENUINE use, not dead code, with this split of duties:
  * The screen builds each answer with the existing shape helpers and hands it to the flow helper: an option tap calls e.g. `recordAnswer(questions, flow, answerFromTap(q.index, o.index))` (records it, clears that question's typed text, step+1); Next calls e.g. `nextFromTyped(questions, flow, answerFromText(q.index, view.typed))` which returns the flow unchanged when given null (Next unusable) and otherwise records it (typed wins, that question's tap dropped) and step+1. The helper may still use answerFromText internally for `nextEnabled`/`answersToSend`.
  * The screen's Send handler calls `submitAnswers(clientRef.current, job.id, answersToSend(questions, flow), questions.map((q) => q.index))` itself (one call, the request path today's screen uses), then on success `apply(result)` + `setFlow(startQuestionFlow())`, and on failure `setFlow(sendFailed(flow, result.message))` (answers kept, still on the check page, view shows sendError). Remove `sendQuestionFlow` from the helper (or keep only if still genuinely used; it must not be the screen's path).
  * Adjust the NEW files mobile/src/ui/jobQuestionFlow.ts, jobQuestionFlow.test.ts and jobQuestionFlow.structure.test.ts accordingly (they are yours; they were written in attempt 3 and are on disk). The structure test should now assert: Send handler calls `submitAnswers(` with `answersToSend(` exactly once in [id].tsx; `answerJob` does not appear in [id].tsx; option press uses `answerFromTap(`; Next uses `answerFromText(` and `disabled` bound to `nextEnabled`; plus the other assertions from Design 3b. The helper test must still show: answerJob call count 0 before Send and exactly 1 after a send (drive the send in the test through `submitAnswers` + `answersToSend` + `sendFailed` the same way the screen does), and the failed-send case keeps answers and shows sendError.
- Run `bun run typecheck` as part of the Tests command; it must exit 0.
- `.harness/evidence/M51zzze/T1-green.log` from attempt 3 is NOT green; overwrite it with the real green run.

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): wrote jobQuestionFlow.ts (with sendQuestionFlow owning answerFromTap/answerFromText/submitAnswers), 17 helper tests and a 7-test structure test (red logged at .harness/evidence/M51zzze/T1-red.log, valid). Rewired [id].tsx, then the existing test jobsScreens.structure.test.ts:60 failed because answerFromTap/answerFromText/submitAnswers no longer appeared in [id].tsx; per the stop rule it reverted [id].tsx to HEAD and returned BLOCKED. Root cause: the packet's design moved all three calls into the helper. The amendment above fixes the design; the helper and tests on disk are a usable starting point.

Escalated: tier (attempt 4, Top)
