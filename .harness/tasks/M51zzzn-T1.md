TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: UI state rework on the Jobs screen plus targeted updates of old-layout tests under a scoped owner OK.

Goal:
On the phone's Jobs screen, New job has no project row of its own: a new job is asked for in the project chosen in the Jobs filter row (FR90). With "All" chosen the New job form (request input and Create) is hidden and the screen shows exactly "Pick a project to start a job" in its place. With a chosen project that is not ready for jobs (FR65, `state !== "ready"`) the form is hidden and the screen says in words that the project is not ready yet (e.g. "<name> is not ready for jobs yet."). Changing the filter changes the project the next job goes to. Tapping a project on Projects (FR89, route param) still opens Jobs with that project chosen in the filter, so New job is usable at once when it is ready.

Relevant Requirements:
.harness/requirements.md FR99 (line ~998), FR89, FR90, FR65; AC98 (line ~1742); AC99 (line ~1747) for the existing-test rule.

Acceptance Criteria:
- M51zzzn-AC1: Mobile tests show New job has no project row of its own (no `job-project-<name>` chips, no separate New job project state), and that with a ready project chosen in the Jobs filter, Create sends one request asking for the job in that project.
- M51zzzn-AC2: Mobile tests show that with "All" chosen the New job form is hidden and "Pick a project to start a job" shows in its place, and that with a not-ready project chosen the form is hidden and the not-ready wording shows.
- M51zzzn-AC3: Mobile tests show that changing the filter changes the project the next job goes to, and that tapping a ready project on Projects opens Jobs with that project chosen and New job usable for it (FR89).

Relevant Files:
- mobile/src/app/jobs.tsx (New job form ~264-321; project chips ~266-290; `const [project, setProject]` ~68; filter state ~67; filter chips ~185-206 incl. `newJobProjectAfterFilter`; `handleCreate` ~121-132; route param ~58-59, ~109-119 using `newJobProjectFromRoute`)
- mobile/src/ui/jobsScreen.ts (`readyProjectChoices` ~82-84, `NEW_JOB_NO_PROJECT_MESSAGE` ~104, `submitNewJob` ~109-118)
- mobile/src/ui/jobsProjectFilter.ts (`newJobProjectAfterFilter` ~42-46, filter helpers)
- mobile/src/ui/projectJobsRoute.ts (`newJobProjectFromRoute` ~25-33)
- Existing tests that touch the old layout: mobile/src/ui/jobsProjectFilter.test.ts (describe "M51zzza-AC4: preselecting the New job project"), mobile/src/ui/jobsLoadProjects.test.ts (M51zzzd-AC2 tests at ~70, ~83), mobile/src/ui/projectJobsRoute.test.ts (M51zzzb-AC2 ~39, ~46), mobile/src/app-routing/jobsProjectFilter.structure.test.ts (M51zzza-AC4 ~41), mobile/src/app-routing/projectToJobs.structure.test.ts (M51zzzb-AC2 ~35), mobile/src/ui/jobsScreen.test.ts ("new job" ~118), mobile/src/app-routing/keyboardHandling.test.ts (~91, Create wiring `submitNewJob(` in jobs.tsx — keep that wiring so this test stays untouched).

Files Allowed To Change:
- mobile/src/app/jobs.tsx
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsProjectFilter.ts
- mobile/src/ui/projectJobsRoute.ts
- New test files under mobile/src/ui/ or mobile/src/app-routing/ (name them for this task, e.g. newJobUsesFilter.test.ts, jobsNewJobFilter.structure.test.ts)
- The existing test files listed above, ONLY under the rule in Constraints.

Constraints:
- Follow existing repository patterns (pure helpers in mobile/src/ui/*.ts with unit tests; `*.structure.test.ts` source-reading tests for jobs.tsx wiring).
- Phone only: no change under server/ or shared/.
- Do not change unrelated behaviour (delete-all link FR98, filter row, job list, polling, keyboard handling all unchanged).
- Do not introduce dependencies. Do not weaken tests.
- EXISTING-TEST RULE (owner OK, AC99): you may edit an existing test ONLY where the assertion you change or delete asserts solely the old layout: the project row inside New job, or preselection of the New job project in that row (e.g. `newJobProjectAfterFilter`, `newJobProjectFromRoute` preselection, "Pick a project first." from a missing New job project). When a test mixes old-layout assertions with other assertions, change only the old-layout lines and keep every other assertion unchanged. Removing a helper that only served preselection is fine, with its preselection-only tests. If making the change would require editing ANY other existing assertion (anything not about the New job project row/preselection), STOP: do not edit it, return BLOCKED and name the test file, test name and the assertion, in Unresolved Issues.
- In your Return, list every existing test file you edited, each test name touched, and one line per edit saying which old-layout assertion it replaced and with what.
- Commit nothing; the orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsProjectFilter.test.ts src/ui/jobsLoadProjects.test.ts src/ui/projectJobsRoute.test.ts src/ui/jobsScreen.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/app-routing/keyboardHandling.test.ts <your new test files> && bunx tsc --noEmit

Return:
- Summary
- Files changed
- Tests run
- Test result
- Existing tests edited (file, test name, old-layout assertion -> replacement)
- Unresolved issues
