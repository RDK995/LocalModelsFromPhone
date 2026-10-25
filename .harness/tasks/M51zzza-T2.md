TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — React Native screen wiring in an existing 251-line screen; ordinary UI implementation checked by source-structure tests plus typecheck (screens are .tsx and not bun-importable, so the oracle is partly structural).

Goal:
Wire the project filter (FR90) into the Ken Code Jobs screen `mobile/src/app/jobs.tsx`, using the pure logic already in `mobile/src/ui/jobsProjectFilter.ts` (task T1, committed): a row of filter choices above the job list, the list filtered on the phone on every render from the latest poll, a no-jobs sentence for an empty chosen project, and the New job form preselected when a ready project is chosen. Add a NEW structure test file pinning the wiring.

Relevant Requirements:
FR90 (.harness/requirements.md lines 922-929): The Jobs screen shows a row of choices above the job list: "All", then one per project in FR63's list as the Mac reports it. Choosing one shows only that project's jobs; the list keeps updating as before (the filter applies to what the Mac returns, on the phone). Opening Jobs from the menu always starts on "All"; the choice is not stored on the phone. When the chosen project has no jobs, the screen says so in words instead of showing an empty list. A job whose project is not in the Mac's project list appears only under "All". Choosing a ready project also preselects it in the New job form; the owner can still change that choice. Phone only; no server change.

What to build in jobs.tsx (read jobsProjectFilter.ts first for the exact exported names and signatures):
1. Keep the FULL project list from `client.listProjects()` in state (e.g. `const [projects, setProjects] = useState<Project[]>([])`), and keep deriving the New job choices with the existing `readyProjectChoices(projects)` (keep that call in the file).
2. Filter state: `const [filter, setFilter] = useState<ProjectFilter>(ALL_PROJECTS)`. Do NOT persist it (no SecureStore / AsyncStorage / store import for it) and do NOT reset it inside the focus effect (returning from a job screen keeps the filter; a fresh open from the menu mounts a new screen via router.push and starts at ALL_PROJECTS).
3. Render a horizontally scrollable or wrapping row of choices from `projectFilterChoices(projects)` above the job list (inside/at the top of the FlatList's ListHeaderComponent, before the existing error/Run queue content is fine), each a TouchableOpacity with `testID={choice.testID}`, highlighted when `choice.project === filter`, styled like the existing New job choice chips (look.segmentBorder / segmentSelected / segmentText / segmentTextSelected).
4. Pressing a choice: `setFilter(choice.project)` and `setProject((current) => newJobProjectAfterFilter(current, choice.project, projects))`. The New job chips keep calling `setProject(name)` so the owner can still change the choice.
5. Rows: `const rows = toJobRows(filterJobsByProject(jobs, filter, projects));` — computed at render from the latest polled `jobs` state, so every later poll is shown filtered. Keep the existing `toJobRows` usage and the existing `job-row-` testIDs.
6. When `noJobsForProjectMessage(filter, rows.length)` is non-null, show it as a Text with `testID="jobs-filter-empty"` (e.g. via FlatList's ListEmptyComponent) instead of an empty list.
7. Update the file's header comment to mention FR90 (M51zzza).

New test file `mobile/src/app-routing/jobsProjectFilter.structure.test.ts` (same style as mobile/src/app-routing/jobsScreens.structure.test.ts: read app/jobs.tsx source with readFileSync and assert on it). Test names prefixed with the criterion id:
- M51zzza-AC1: jobs.tsx imports and calls projectFilterChoices, renders `choice.testID`, initialises the filter with `useState<ProjectFilter>(ALL_PROJECTS)`; the focus effect body does not call setFilter; the file does not reference SecureStore/AsyncStorage/a store import for the filter (assert no "AsyncStorage" and no "setItem" in the file, and no `setFilter(` inside the useFocusEffect callback text).
- M51zzza-AC2: rows are built as `toJobRows(filterJobsByProject(jobs, filter, projects))` at render (outside the focus effect) and the poller's onUpdate still sets the unfiltered `setJobs(r.value.jobs)`.
- M51zzza-AC3: jobs.tsx calls noJobsForProjectMessage and renders testID "jobs-filter-empty".
- M51zzza-AC4: the filter press calls newJobProjectAfterFilter and the New job chips still call `setProject(name)`.

Relevant Files:
- mobile/src/app/jobs.tsx (change)
- mobile/src/ui/jobsProjectFilter.ts (read; do not change)
- mobile/src/app-routing/jobsScreens.structure.test.ts (style reference; do not change — it asserts jobs.tsx still contains createJobPoller, listJobs, toJobRows, showRunQueue(, testID="run-queue", readyProjectChoices, submitNewJob, /job/, job-row-, useLook(), useFocusEffect)
- mobile/src/app-routing/keyboardHandling.test.ts and mobile/src/ui/screenLook.test.ts (existing tests that read jobs.tsx; they must keep passing unchanged)

Files Allowed To Change:
- mobile/src/app/jobs.tsx
- mobile/src/app-routing/jobsProjectFilter.structure.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour (Run queue, New job create, keyboard avoidance, row tap to /job/<id> unchanged).
- Do not edit ANY existing test file. If an existing test fails because of your change, stop and report it in Unresolved Issues with the test name and assertion — do not edit it (the owner must OK any existing-test edit).
- Do not introduce dependencies.
- Do not weaken tests.
- No server file changes; no files outside the two allowed.
- Red -> Green -> Refactor: write the new structure test first, see it fail, then change jobs.tsx.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/jobsProjectFilter.test.ts src/ui/jobsScreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
