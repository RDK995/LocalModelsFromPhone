TASK — M63zzzzzzu T2: the job page's "can't show" card with Carry on and Stop (phone only)

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "screen card in a 1100-line page wired to T1 helpers with the existing confirm flow; checked by source-structure tests" }

Goal:
On the phone job page (mobile/src/app/job/[id].tsx), when `cantShowWait(job)` is non-null, show a card with its text, the time the job started waiting, and the raw `waiting_for` value, a Carry on button (only when `canCarryOn`) and a Stop button (only when `canStop`). After either button the page shows the job's new state (via the existing `apply`), and the job log (the existing progress commentary, which reads `job.events`) then has the server's `carried_on_without_answer` or `stopped` line.

Relevant Requirements:
FR257 (1)-(4) — .harness/requirements.md lines 5622-5638; AC256 lines 7638-7643; FR73 lines 801-807 (Stop). Milestone M63zzzzzzu AC1-AC3 in .harness/milestones.md (section `## M63zzzzzzu`). Layout: second tab of the agreed prototype (not reachable from here) — follow the package / library-step / task-question card styles already on this page.

Already built in T1 (commit db9cee1f; use, do not redo):
- mobile/src/ui/jobsScreen.ts: `CANT_SHOW_WAIT_TEXT`, `cantShowWait(job): CantShowWait | null` → `{ text, waitingSince (raw ISO), waitingFor (raw string), canCarryOn, canStop }` — null unless waiting_for_you and no other waiting card (questions, proposal, package, library step, task question) renders.
- `carryOn(client, jobId, confirm?) : Promise<ActionResult>` (needsConfirm on confirmation_required; `{ ok:false, message }` with the server's message otherwise).
- Existing `stop(client, jobId)` in jobsScreen.ts (~570) uses the client's `stopJob` (FR73); the page already uses it for the `job-stop` button (~1005).
- mobile/src/ui/jobProgress.ts already renders `carried_on_without_answer` as "You carried on without an answer" and `stopped` as "You stopped the job".

Acceptance Criteria:
1. Card renders only when `cantShowWait(job)` is non-null (compute it with the other per-render values ~308-318, e.g. `const cantShow = cantShowWait(job);`), placed with the other waiting cards (after the task-question / library-step cards). testIDs: container `job-cant-show`, text `job-cant-show-text` (renders `cantShow.text`), waiting time `job-cant-show-since` (e.g. "Waiting since {formatUpdatedAt(cantShow.waitingSince)}" — use the same time formatter the task-question card uses for `Asked ...`), raw value `job-cant-show-waiting-for` (e.g. "Waiting for: {cantShow.waitingFor}").
2. Carry on: TouchableOpacity testID `job-cant-show-carry-on`, rendered only when `cantShow.canCarryOn`, `onPress={() => runConfirmable((c) => carryOn(clientRef.current, job.id, c))}` — reuse the existing `runConfirmable` unchanged (it already shows the "Are you sure?" alert on needsConfirm, applies the new job on success and shows the message on failure).
3. Stop: TouchableOpacity testID `job-cant-show-stop`, rendered only when `cantShow.canStop`, `onPress={async () => apply(await stop(clientRef.current, job.id))}` exactly like the existing `job-stop` button.
4. Structure tests in mobile/src/app-routing/jobsScreens.structure.test.ts (new `describe("job/[id].tsx can't-show card (FR257)")` only, following the existing source-text pattern there, e.g. the FR256 describe ~222): every testID above is present; the card is guarded by the `cantShowWait(` result; the Carry on button is guarded by `canCarryOn` and calls `carryOn(clientRef.current, job.id, ` inside `runConfirmable(`; the Stop button is guarded by `canStop` and calls `stop(clientRef.current, job.id)`; the existing `job-task-question`, `job-library-step` and `job-stop` testIDs are still present.

Relevant Files:
- mobile/src/app/job/[id].tsx (imports ~30-70, apply ~267, per-render values ~300-318, runConfirmable ~320-345, task-question card ~740, library-step card ~785, job-stop ~1005)
- mobile/src/ui/jobsScreen.ts (T1 helpers; read only unless an export is missing)
- mobile/src/app-routing/jobsScreens.structure.test.ts (pattern)

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts (new tests only; you may ADD a helper name to an existing import/helper list only if a test fails without it)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. No hooks after the page's early returns.
- No server/ or shared/ file changes at all.
- Do not weaken tests. Do not change or delete ANY existing `expect` line; only add new tests. If an existing test fails, stop and return BLOCKED naming file:line.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/jobsScreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
