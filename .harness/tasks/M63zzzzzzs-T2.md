TASK — M63zzzzzzs T2: the job page's task-question card (options, Send, past-reply confirmation, error refresh)

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "screen card with local picked-option state, confirm flow and refresh-on-error in a 1049-line page; UI checked by source-structure tests plus a unit-tested helper" }

Goal:
On the phone job page (mobile/src/app/job/[id].tsx), a job waiting for an undecided task question shows a card with the task number, the question, when it was asked, one button per option and a Send button disabled until an option is picked. Send posts the picked index through the T1 action with the same past-reply confirmation handling as the package card; a 409 or 400 reply shows the server's message and refreshes the job.

Relevant Requirements:
FR256 (1), (2), (4) — .harness/requirements.md lines 5605-5621; AC255 lines 7634-7637. Layout: first tab of the agreed prototype (heading with the task number, question text, asked time, option buttons stacked, Send button under them). The prototype link is not reachable from here; follow the package / library-step card styles already on this page.

Already built in T1 (commit d3b8e47d; use, do not redo):
- `pendingTaskQuestion(job): PendingTaskQuestion | null` in mobile/src/ui/jobsScreen.ts — `{ taskNumber (1-based), question, askedAt (raw ISO), options }`, null unless waiting_for_you + waiting_for "task_question" + undecided.
- `answerTaskQuestion(client, jobId, choice, confirm?) : Promise<ActionResult>` in jobsScreen.ts (needsConfirm on `confirmation_required`; `{ ok:false, message }` with the server's message on 409 wrong_state / 400 invalid_request).
- "Waiting for you: a question" label already comes through `toJobView(...).stateLabel` (page) — nothing to do for it here.
- The log's `task_question_answered` line already shows the option text (server event detail "task <n>: <option>").
- `loadJob(client, id)` in mobile/src/ui/jobDelete.ts returns `{ kind: "job", job } | { kind: "deleted" }` (throws on other errors).

Acceptance Criteria:
- AC4 helper: add an exported helper in mobile/src/ui/jobsScreen.ts, e.g. `sendTaskAnswer(client: Pick<APIClient, "answerTaskQuestion" | "getJob">, jobId, choice, confirm?)`, that calls `answerTaskQuestion`; on success returns its result; on needsConfirm returns it unchanged (no refresh); on any other failure re-loads the job (getJob, treating `deleted_at` / `job_deleted` like loadJob does — you may import loadJob from ./jobDelete if that creates no import cycle, otherwise inline the same logic) and returns `{ ok: false, message: <the server's message from the failed send>, job?: <refreshed JobView when the reload succeeded> }`. A failing reload must not hide the send's message. Unit tests in mobile/src/ui/jobsScreen.test.ts (new tests only): 409 wrong_state → message is the server's text and job is the reloaded job; 400 invalid_request → same; needsConfirm → no getJob call; success → the new job.
- AC1: the card renders only when `pendingTaskQuestion(job)` is non-null, with testIDs: container `job-task-question`, heading `job-task-question-heading` (text like "Question about task {taskNumber}"), question text `job-task-question-text`, asked time `job-task-question-asked` (format the ISO `askedAt` the same way other times on this page / in mobile/src/ui are formatted; if there is no shared formatter, a small pure helper in jobsScreen.ts with a unit test is fine), one TouchableOpacity per option with testID `job-task-question-option-${i}` showing the option text and visibly marking the picked one (e.g. accent border/background plus `accessibilityState={{ selected }}`), and a Send TouchableOpacity testID `job-task-question-send` with `disabled={picked === null}` (and a dimmed style when disabled).
- AC2: Send calls `runConfirmable`-style handling: the first call without confirm; if needsConfirm, the same "Are you sure?" Alert as `runConfirmable` (lines ~310-330) and a retry with confirm true. On success `apply(result)` (page shows the new job state) and the picked option resets to null. Prefer reusing `runConfirmable` and extending it minimally if needed for the refresh; do not change the behaviour of the existing package/library-step/other callers of runConfirmable.
- AC4 (page): on a non-confirm failure (from either the first call or the confirmed retry), the page shows the message via `setActionError(message)` (the existing error line) and, when the helper returned a refreshed job, `setJob(job)`; the picked option resets to null.
- Picked-option state: a `useState<number | null>` declared with the other hooks near the top of the component (hooks must not be after the early returns at ~line 270-290); reset it to null when the question changes (e.g. keyed on `job.task_question?.at`).
- Structure tests in mobile/src/app-routing/jobsScreens.structure.test.ts (new `describe`/`it` only, following the existing source-text pattern there): every testID above is present; the Send button source has `disabled={` tied to the picked state; the send path calls `sendTaskAnswer(clientRef.current, job.id, ` with the picked index; the card is guarded by the pendingTaskQuestion result; the package card testIDs are still present.

Relevant Files:
- mobile/src/app/job/[id].tsx (imports ~30-70, hooks ~110-130, apply ~258-265, view/pkg setup ~292-308, runConfirmable ~310-330, package card ~700-725, library-step card after it)
- mobile/src/ui/jobsScreen.ts (T1 helpers; act ~378; ActionResult ~375)
- mobile/src/ui/jobDelete.ts (loadJob ~109)
- mobile/src/ui/jobsScreen.test.ts, mobile/src/app-routing/jobsScreens.structure.test.ts (patterns)
- shared/api.ts (read only)

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts (new tests only)
- mobile/src/app-routing/jobsScreens.structure.test.ts (new tests only; you may ADD a helper name to an existing import/helper list only if a test fails without it)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- No server/ or shared/ file changes at all; the server's question/answer behaviour is unchanged.
- Do not weaken tests. Do not change or delete ANY existing `expect` line; only add new tests. If an existing test fails, stop and return BLOCKED naming file:line.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/jobProgress.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
