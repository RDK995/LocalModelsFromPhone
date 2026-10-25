TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: wire T1's delete logic into the Job screen (Delete replaces Cancel, confirmation, deleted-job view, pop-up closes) plus structure tests and one existing-test edit under the FR93-FR97 standing OK.

Goal:
On the Job screen (mobile/src/app/job/[id].tsx), a job in one of the seven deletable states shows a "Delete job" button; tapping it asks for confirmation (through `askWithAlert` from mobile/src/ui/confirmAlert.ts and `confirmDeleteJob` from mobile/src/ui/jobDelete.ts, both added by M51zzzj-T1 — read them first). It replaces today's Cancel button (lines ~765-772, `canCancel(job) && ... testID="job-cancel"`), which is removed from the screen. When the job turns out to be deleted — because the owner just deleted it here, or because the poll (`loadJob` from jobDelete.ts) says so for an old link or notification, or because it was deleted elsewhere while the progress pop-up is open — the screen stops showing the job, closes the progress pop-up, and shows the `jobDeletedView(progressOpen)` message.

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979), and edge cases ~1984-1992 (pop-up open when deleted: it closes and says the job is gone; old link: says it was deleted).
- M51zzzj-AC1: Mobile tests show the Job screen offers Delete with a confirmation for each of the seven deletable states and not for the other four, that it replaces Cancel on a not-started job, and that confirming sends one delete request while declining sends none.
- M51zzzj-AC3: ... opening a deleted job's id shows that it was deleted, and an open progress pop-up closes and says the job is gone when its job is deleted.
- Owner standing OK (requirements Decisions 2667-2692, AC96): existing tests that assert only behaviour FR93-FR97 replace (here: Cancel on a not-started job) may be updated; any other existing-test edit needs the owner's OK.

Acceptance Criteria:
1. mobile/src/app/job/[id].tsx:
   - Import `canDelete`, `confirmDeleteJob`, `jobDeletedView`, `loadJob` from "@/ui/jobDelete" and `askWithAlert` (whatever T1 named it) from "@/ui/confirmAlert". Remove the `canCancel` and `cancel` imports and the Cancel button block entirely (no `testID="job-cancel"` remains). Update the file's header comment ("or cancel a queued job") to say delete (FR96).
   - New state `const [deletedMessage, setDeletedMessage] = useState<string | null>(null);`.
   - The poller's `load` returns `loadJob(client, String(id))`; in `onUpdate`, `r.ok && r.value.kind === "deleted"` -> `const v = jobDeletedView(<current progressOpen>)` (use a ref or functional setState so the value is current, not a stale closure), `setProgressOpen(v.progressOpen)`, `setDeletedMessage(v.message)`, `setJob(null)`, and stop the poller; `r.ok && kind === "job"` -> `setJob(r.value.job)` as today; failure unchanged (`setLoadError`).
   - When `deletedMessage !== null`, the screen renders only that message (a `Text` with `testID="job-deleted"`) in the same SafeAreaView style as the loading view; this check comes before the `job === null` loading view. The progress Modal is not rendered (or rendered with visible false) in that case.
   - Where the Cancel block was, render `{canDelete(job) && (<TouchableOpacity ... onPress={handleDelete} testID="job-delete" accessibilityRole="button"><Text ...>Delete job</Text></TouchableOpacity>)}` using the existing button style; a destructive look (e.g. `look.danger` background, as the Throw away button uses if it does) is fine.
   - `handleDelete` = `async () => { const o = await confirmDeleteJob(askWithAlert(...), clientRef.current, job.id); if (o.kind === "deleted") { const v = jobDeletedView(progressOpen); setProgressOpen(v.progressOpen); setDeletedMessage(v.message); setJob(null); } else if (o.kind === "failed") setActionError(o.message); }` (declined does nothing). `confirmDeleteJob(` appears exactly once in the file and `deleteJob(` is never called directly from the screen.
   - Nothing else changes: sign-off section, scenario step, questions flow, package/library sections, Stop/Resume/Throw away/Send back, state line, progress pop-up content.
2. New test mobile/src/app-routing/jobDelete.structure.test.ts (style of mobile/src/app-routing/jobsScreens.structure.test.ts / jobProgressPopup.structure.test.ts: read the .tsx source as text), names prefixed with criterion ids:
   - `M51zzzj-AC1:` the source has `testID="job-delete"` gated by `canDelete(job)`, has no `testID="job-cancel"`, no `canCancel(` and no `cancel(clientRef` call; the Delete onPress reaches `confirmDeleteJob(` exactly once, passing the confirmation ask (`askWithAlert`), and never calls `deleteJob(` directly.
   - `M51zzzj-AC1:` behavioural tie-in: import `canDelete` and assert, for all eleven states, the button would show exactly for the seven (this duplicates T1's unit test on purpose so the screen's gate is pinned to it).
   - `M51zzzj-AC3:` the poller loads through `loadJob(`; a `"deleted"` outcome calls `jobDeletedView(`, `setProgressOpen(`, `setDeletedMessage(`; the screen renders `testID="job-deleted"` when `deletedMessage !== null`, and that branch comes before the `testID="job-loading"` branch.
3. Existing test edit under the standing OK (the only one allowed): in mobile/src/app-routing/jobsScreens.structure.test.ts, test "uses every job action" (~lines 47-62), replace the `"canCancel"` entry with `"canDelete"` and add `"confirmDeleteJob"`; leave every other entry (including `"cancel"`) and every other test untouched. If any OTHER existing test fails or seems to need a change, stop and return FAIL naming it — do not edit it.

Relevant Files:
- mobile/src/app/job/[id].tsx (imports 9-84, state 87-105, poller 106-135, apply 202-209, loading view 211-222, runConfirmable/handleThrowAway 238-270, Cancel 765-772, Modal 776-811)
- mobile/src/ui/jobDelete.ts, mobile/src/ui/confirmAlert.ts (from T1) — read-only
- mobile/src/app-routing/jobsScreens.structure.test.ts (one edit as above), jobProgressPopup.structure.test.ts, changeBoxPosition.structure.test.ts, jobQuestionFlow.structure.test.ts, keyboardHandling.test.ts, mobile/src/ui/screenLook.test.ts — must still pass

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobDelete.structure.test.ts (new)
- mobile/src/app-routing/jobsScreens.structure.test.ts (only the edit in criterion 3)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- No server, shared, jobDelete.ts/confirmAlert.ts/client.ts, or jobs.tsx change in this task.
- The repo-wide `bun run lint` has ~50 pre-existing errors in old test files; do not fix them. Lint only the files you touch (command below).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/jobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 "src/app/job/[id].tsx" src/app-routing/jobDelete.structure.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
