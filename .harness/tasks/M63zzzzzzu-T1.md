TASK — M63zzzzzzu T1: client carry-on call, the can't-show-card helper, the carry-on action and its log line (phone only)

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "new client call plus a pure decision helper combining five existing pending-item helpers; unit-test oracle is clear" }

Goal:
Give the phone what the job page (T2) needs for FR257's safety net: an app server client call for `POST /v1/jobs/{id}/carry-on`, a pure helper that says whether the "can't show" card shows for a job and what it contains, an action wrapper for Carry on, and a readable job-log line for the server's `carried_on_without_answer` event.

Relevant Requirements:
FR257 (1), (2), (4) — .harness/requirements.md lines 5622-5638; AC256 lines 7638-7643. Milestone M63zzzzzzu AC1, AC2 in .harness/milestones.md (section `## M63zzzzzzu`).

Server facts (already built in M63zzzzzzt; read only, do NOT change server/ or shared/):
- server/src/http/jobRoutes.ts ~414-423: `POST /v1/jobs/{id}/carry-on`, body optional `{ "confirm": true }` (FR6 reply-being-written confirm, same as package/allow), returns the served JobView on success; 409 `wrong_state` with a plain reason otherwise; 409 `confirmation_required` when a chat reply is being written.
- The server records event `{ kind: "carried_on_without_answer", detail: <waiting_for value> }` (server/src/jobs/jobs.ts ~1783).
- shared/api.ts `JobView.waiting_for` is typed `"answers" | "approval" | "package" | "library_step" | "task_question" | null`, but a newer server may send any string; the helper must treat it as a plain string at runtime.

Acceptance Criteria:
1. Client: add `carryOnJob(id: string, confirm?: boolean): Promise<JobView>` to the APIClient in mobile/src/api/client.ts next to `answerTaskQuestion` (~623), following `allowPackage` exactly: `this.jobCall("POST", `/v1/jobs/${encodeURIComponent(id)}/carry-on`, "carry on job", confirm ? { confirm: true } : {})`, with a doc comment naming FR257. Test (new file mobile/src/api/clientJobCarryOn.test.ts, following the fetch-mocking pattern of mobile/src/api/clientJobDelete.test.ts or mobile/src/api/client.test.ts): method POST, path `/v1/jobs/<encoded id>/carry-on`, body `{}` without confirm and `{"confirm":true}` with it, returns the JobView; a 409 wrong_state reply rejects with the server's code/message the same way other job calls do.
2. Helper in mobile/src/ui/jobsScreen.ts: export `CANT_SHOW_WAIT_TEXT = "This job is waiting for an answer, but this version of the app doesn't know how to show it."` and
   `export interface CantShowWait { text: string; waitingSince: string; waitingFor: string; canCarryOn: boolean; canStop: boolean }`
   `export function cantShowWait(job: JobView): CantShowWait | null`
   Returns null unless `job.state === "waiting_for_you"`. Returns null when any other waiting card would render: `pendingQuestions(job).length > 0`, `pendingProposal(job) !== null`, `pendingPackage(job) !== null`, `pendingLibraryStep(job) !== null`, or `pendingTaskQuestion(job) !== null` (use those existing functions — the card must show exactly when none of them renders). Otherwise returns: `text: CANT_SHOW_WAIT_TEXT`; `waitingSince: job.updated_at` (raw ISO; the server sets updated_at when the job starts waiting — there is no separate waiting-since field); `waitingFor: String(job.waiting_for ?? "")` raw (a null waiting_for gives ""); `canCarryOn: waitingFor !== "answers" && waitingFor !== "approval"`; `canStop: jobActions(job).stop` (the phone's existing rule for when Stop is offered, i.e. the server's `actions.stop` when served). Unit tests (new tests only, in mobile/src/ui/jobsScreen.test.ts): an unknown value (e.g. `"something_new"` cast) shows the card with the exact text, updated_at and raw value, canCarryOn true; "package" with no request, and with the last request already decided → card; "package" with an undecided last request → null; same two cases for "library_step" and "task_question" (missing task_question, decided task_question → card; undecided → null); "answers" with no pending questions → card with canCarryOn false; "approval" with no pending proposal → card with canCarryOn false; "answers" with a pending question → null; a job not waiting_for_you (e.g. running) → null; canStop follows `actions.stop` true/false.
3. Action: export `carryOn(client: Pick<APIClient, "carryOnJob">, jobId: string, confirm?: boolean): Promise<ActionResult>` in jobsScreen.ts using the existing `act(...)` (~385), like `allowPackage`. Unit tests: success returns `{ ok: true, job }`; a `confirmation_required` ServerError gives needsConfirm; a 409 wrong_state gives `{ ok: false, message }` with the server's message.
4. Log line: in mobile/src/ui/jobProgress.ts event-text switch (~100-140), add `case "carried_on_without_answer": return withDetail("You carried on without an answer", detail);` near the task_question / package cases. Unit test (new, in mobile/src/ui/jobProgress.test.ts): a job whose events include `{ kind: "carried_on_without_answer", detail: "package" }` has a commentary line containing "You carried on without an answer".

Relevant Files:
- mobile/src/api/client.ts (stopJob ~577, allowPackage ~613, answerTaskQuestion ~623)
- mobile/src/ui/jobsScreen.ts (pendingQuestions ~176, pendingProposal ~233, act ~385, pendingPackage ~403, pendingTaskQuestion ~441, pendingLibraryStep ~488, jobActions ~532)
- mobile/src/ui/jobProgress.ts
- mobile/src/ui/jobsScreen.test.ts, mobile/src/ui/jobProgress.test.ts, mobile/src/api/clientJobDelete.test.ts (patterns)
- shared/api.ts (read only)

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/api/clientJobCarryOn.test.ts (new)
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts (new tests only)
- mobile/src/ui/jobProgress.ts
- mobile/src/ui/jobProgress.test.ts (new tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- No server/ or shared/ file changes at all.
- Do not weaken tests. Do not change or delete ANY existing `expect` line; only add new tests. If an existing test fails, stop and return BLOCKED naming file:line.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/api/clientJobCarryOn.test.ts src/ui/jobsScreen.test.ts src/ui/jobProgress.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
