TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: add the "Delete all dead jobs" button to the Jobs screen wired to T1's confirmDeleteDead, removing deleted jobs from the list at once, plus a structure test.

Goal:
On the Jobs screen (mobile/src/app/jobs.tsx), a "Delete all dead jobs" button asks one confirmation (`askWithAlert` from mobile/src/ui/confirmAlert.ts) and deletes every dead job under the current project filter through `confirmDeleteDead(ask, clientRef.current, filter)` from mobile/src/ui/jobDelete.ts (both added by M51zzzj-T1 — read them first). On `done`, the deleted ids leave the list at once (`setJobs((j) => withoutJobs(j, o.ids))`) and the outcome's message (count, or "none") is shown; on `failed`, the message is shown; on `declined`, nothing happens.

Relevant Requirements:
- FR96 (.harness/requirements.md 968-979): "The Jobs screen has 'Delete all dead jobs': after one confirmation it deletes every dead job shown under the current filter, and reports how many." FR90 (922-929): the project filter (`filter` state, null = All).
- Edge case: "Delete all dead jobs" with no dead jobs under the filter: it says so and deletes nothing.
- M51zzzj-AC2: Mobile tests show "Delete all dead jobs" on the Jobs screen asks one confirmation, sends one request carrying the current project filter (none on "All"), reports the returned count, and says there are none when the count is 0.
- M51zzzj-AC3: Mobile tests show deleted jobs disappear from the Jobs list and its project filter after a delete ...

Acceptance Criteria:
1. mobile/src/app/jobs.tsx:
   - Import `confirmDeleteDead`, `withoutJobs` from "@/ui/jobDelete" and the ask helper from "@/ui/confirmAlert". New state `const [deleteDeadMessage, setDeleteDeadMessage] = useState<string | null>(null);`.
   - `handleDeleteDead` (useCallback depending on `filter`): `setDeleteDeadMessage(null); const o = await confirmDeleteDead(<ask>, clientRef.current, filter); if (o.kind === "done") { setJobs((j) => withoutJobs(j, o.ids)); setDeleteDeadMessage(o.message); } else if (o.kind === "failed") setDeleteDeadMessage(o.message);`.
   - A button `testID="jobs-delete-dead"`, label "Delete all dead jobs", `accessibilityRole="button"`, existing button styling of this screen, placed near the filter chips / list header (shown whenever the jobs list is shown in Ken Code mode); and a `Text testID="jobs-delete-dead-message"` rendering `deleteDeadMessage` when not null. `confirmDeleteDead(` appears exactly once and `deleteDeadJobs(` is never called directly from the screen.
   - The list keeps being rendered from `filterJobsByProject(jobs, filter, projects)` as today, so jobs removed by `withoutJobs` also leave the filtered view. Nothing else changes (poller, New job form, Run queue, filter chips, FR89 route params, keyboard layout).
   - Update the header comment to mention FR96's Delete all dead jobs.
2. New test mobile/src/app-routing/jobsDeleteDead.structure.test.ts (source-as-text style of mobile/src/app-routing/jobsProjectFilter.structure.test.ts), names prefixed with criterion ids:
   - `M51zzzj-AC2:` jobs.tsx has `testID="jobs-delete-dead"` with the text "Delete all dead jobs"; its handler calls `confirmDeleteDead(` exactly once with the ask helper, `clientRef.current` and `filter`; `deleteDeadJobs(` does not occur in the file; the message is rendered under `testID="jobs-delete-dead-message"`.
   - `M51zzzj-AC3:` on a done outcome the handler calls `setJobs(` with `withoutJobs(`, and the rendered list still comes from `filterJobsByProject(jobs, filter, projects)` (or whatever the exact existing call is — read it).
   - `M51zzzj-AC2:` behavioural tie-in: with a fake client and a fake ask, `confirmDeleteDead` on `filter` null sends `deleteDeadJobs(null)` once and on "demo" sends `deleteDeadJobs("demo")` once, after exactly one ask (pins the screen's call to the same function).

Relevant Files:
- mobile/src/app/jobs.tsx (imports 10-50, state 52-75, poller 76-102, handlers 115-135, render 140-313; filter chips ~172-187)
- mobile/src/ui/jobDelete.ts, mobile/src/ui/confirmAlert.ts (from T1), mobile/src/ui/jobsProjectFilter.ts — read-only
- mobile/src/app-routing/jobsProjectFilter.structure.test.ts, jobsLoadProjects.structure.test.ts, jobsScreens.structure.test.ts, projectToJobs.structure.test.ts, keyboardHandling.test.ts, mobile/src/ui/screenLook.test.ts — read-only; must still pass

Files Allowed To Change:
- mobile/src/app/jobs.tsx
- mobile/src/app-routing/jobsDeleteDead.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why.
- No server, shared, jobDelete.ts/confirmAlert.ts/client.ts, or job/[id].tsx change.
- Lint only the files you touch (repo-wide lint has ~50 pre-existing errors in old tests; do not fix them).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobsDeleteDead.structure.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/jobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 src/app/jobs.tsx src/app-routing/jobsDeleteDead.structure.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
