TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: small async helper plus one React Native focus-effect rewiring; the screen half's oracle is structural only (jobs.tsx is not bun-importable), and the red-before-green proof must be recorded.

Goal:
Fix the live bug where the Ken Code Jobs screen asks the Mac for the project list BEFORE it has set the phone's token on its own API client. Today `mobile/src/app/jobs.tsx:92-100` calls `client.listProjects()` right after `poller.start()`; the poller's `load` only sets the token after `await getToken()` (jobs.tsx:76-79), so the project request goes without Authorization, the Mac answers 401, `.catch(() => {})` swallows it, and `projects` stays `[]` for the visit: the filter row shows only "All", New job shows no project chips, nothing is preselected, and Create says "Pick a project first." This happens on every way in (tapping a project on Projects, and the ☰ menu's Jobs entry), because both push a fresh Jobs screen with a fresh tokenless client (jobs.tsx:58). Full diagnosis: .harness/evidence/M52/redo-diagnosis.md (read "ROOT-CAUSE", "Smallest fix" and "Reproducing test").

Relevant Requirements:
FR89 (.harness/requirements.md ~917-921): tapping a project opens Jobs filtered to it; a ready tapped project is preselected in New job.
FR90 (~922-929): the Jobs screen shows "All" then one choice per project in FR63's list as the Mac reports it.
Milestone criteria (verbatim):
- M51zzzd-AC1: A mobile test reproduces the live failure path: the Jobs screen's project-list loading, driven with a fake API client whose project-list call refuses (as the Mac's 401 does) unless the token was set first and an asynchronous token read, returns the Mac's projects with the token set before the project list is asked for; the test fails on the code at this milestone's Baseline (red recorded) and passes after the fix.
- M51zzzd-AC2: Mobile tests show the Jobs screen loads its project list only through that tested sequence on every way in (project tap and ☰ menu; no project-list call before the token is set), and that with the list so loaded a tap on a ready project gives a filter row of "All" plus every listed project and that project preselected in New job, so Create does not say "Pick a project first." (FR89, FR90).

Design (follow it; small deviations are fine if you say why):
1. In `mobile/src/ui/jobsScreen.ts` ADD (change nothing existing):
   `export async function loadProjectsWithToken(client: Pick<APIClient, "setToken" | "listProjects">, getToken: () => Promise<string | null>): Promise<Result<{ projects: Project[] }>>`
   - `const token = await getToken(); if (token) client.setToken(token);` THEN `await client.listProjects()`; return `{ ok: true, projects }`.
   - On a thrown error return `{ ok: false, message: describeError(e) }` (describeError is already imported there; use whatever the file's existing failure branches do). Do not swallow silently inside the helper.
   - Use the existing `Result<T>` type (jobsScreen.ts:52) and import `Project` type the same way the file already imports types from `@shared/api`.
2. In `mobile/src/app/jobs.tsx`, inside the existing `useFocusEffect(useCallback(() => {...}, [mode]))` body, replace the bare `client.listProjects().then(...).catch(...)` with
   `loadProjectsWithToken(client, getToken).then((r) => { if (active && r.ok) setProjects(r.projects); });`
   (a failed load leaves projects as they are; the job list's own error line reports an unreachable Mac — keep a short comment saying so). After the change jobs.tsx must contain NO `.listProjects(` call anywhere. Keep the focus effect's closing text `}, [mode])` exactly (existing structure tests slice on it), keep `poller.start()`, the param effects, preselect effect, testIDs and everything else unchanged. Import `loadProjectsWithToken` from "@/ui/jobsScreen" alongside the existing imports.
3. Tests — NEW files only:
   a. `mobile/src/ui/jobsLoadProjects.test.ts` (bun:test, import style as mobile/src/ui/jobsScreen.test.ts and mobile/src/ui/projectJobsRoute.test.ts):
      * `M51zzzd-AC1` describe/it names. Build a fake client `{ token: null as string|null, calls: [] as string[], setToken(t){ this.token=t; calls.push("setToken:"+t) }, async listProjects(){ calls.push("listProjects"); if (this.token === null) throw new UnauthorizedError(); return [ready("m51-ts"), ready("m51-py"), ready("m52-ts")]; } }` (UnauthorizedError from "@/api/client" — check its constructor signature; a Project helper like `ready(name)` as in projectJobsRoute.test.ts:40, with `language`, `folder`, `state: "ready"` as the Project type needs). The fake `getToken` must be genuinely asynchronous: e.g. `() => new Promise((res) => setTimeout(() => res("t"), 5))`.
        - asserts `loadProjectsWithToken(fake, getToken)` resolves `{ ok: true, projects: <the three> }`, and `calls` equals `["setToken:t", "listProjects"]` (token set before the list was asked for).
        - asserts that with `getToken` resolving `null` the result is `ok: false` with a non-empty message (the 401 is reported, not swallowed into an empty list).
        - A reproduction of the baseline sequence: a test that mimics the OLD order (start an async token read without awaiting, then call `fake.listProjects()` immediately) rejects with UnauthorizedError — this documents the live failure mode the helper fixes. Name it clearly, e.g. "M51zzzd-AC1: the old order (list asked before the awaited token) is refused".
      * `M51zzzd-AC2` (pure, using the helper's loaded list): with the list loaded through `loadProjectsWithToken`, for the project-tap way in (param "m52-ts"): `projectFilterChoices(list)` is "All" plus all three names in order; `filterFromJobsParam("m52-ts")` is "m52-ts"; `newJobProjectFromRoute(null, "m52-ts", list)` is "m52-ts"; and `submitNewJob(fakeJobClient, "m52-ts", "make it shout")` does NOT return `NEW_JOB_NO_PROJECT_MESSAGE` (fake `createJob` returning a job — check submitNewJob's client Pick for the method name). For the ☰ menu way in (no param): `filterFromJobsParam(undefined)` is the All filter and `readyProjectChoices(list)` has all three names. Read mobile/src/ui/jobsProjectFilter.ts and mobile/src/ui/projectJobsRoute.ts for exact signatures and the ALL_PROJECTS value.
   b. `mobile/src/app-routing/jobsLoadProjects.structure.test.ts` (read-source style as mobile/src/app-routing/projectToJobs.structure.test.ts, slicing the focus body the same way):
      * `M51zzzd-AC2`: jobs.tsx contains no `.listProjects(` anywhere; the focus body calls `loadProjectsWithToken(client, getToken)`; jobs.tsx imports `loadProjectsWithToken` from "@/ui/jobsScreen"; the call is not guarded by the route parameter (the focus body does not mention `projectParam` or `paramKey`), so both ways in (project tap, ☰ menu — mobile/src/ui/headerMenu.ts routes "/jobs") run it; the `useCallback` deps stay `[mode]`.
4. Red -> Green: write both new test files FIRST and run them against the unchanged source; save that run's full output to `.harness/evidence/M51zzzd/T1-red.log` (it must show failures: the helper does not exist / jobs.tsx still has `.listProjects(`). Then implement, and save the green run of the Tests command below to `.harness/evidence/M51zzzd/T1-green.log`.

Relevant Files:
- mobile/src/app/jobs.tsx (focus effect lines 70-106)
- mobile/src/ui/jobsScreen.ts (Result type :52, readyProjectChoices :82, NEW_JOB_NO_PROJECT_MESSAGE :86, submitNewJob :91)
- mobile/src/ui/jobsProjectFilter.ts, mobile/src/ui/projectJobsRoute.ts, mobile/src/ui/headerMenu.ts
- mobile/src/api/client.ts (setToken :308, UnauthorizedError :202, listProjects :450), mobile/src/api/secureStoreToken.ts (getToken)
- Existing tests that read or pin these and must keep passing UNCHANGED: mobile/src/ui/jobsScreen.test.ts, mobile/src/ui/jobsProjectFilter.test.ts, mobile/src/ui/projectJobsRoute.test.ts, mobile/src/app-routing/jobsProjectFilter.structure.test.ts, mobile/src/app-routing/projectToJobs.structure.test.ts, mobile/src/app-routing/jobsScreens.structure.test.ts, mobile/src/app-routing/keyboardHandling.test.ts

Files Allowed To Change:
- mobile/src/ui/jobsScreen.ts
- mobile/src/app/jobs.tsx
- mobile/src/ui/jobsLoadProjects.test.ts (new)
- mobile/src/app-routing/jobsLoadProjects.structure.test.ts (new)
- .harness/evidence/M51zzzd/T1-red.log, .harness/evidence/M51zzzd/T1-green.log (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file at all. If an existing test fails because it pins the old behaviour and cannot pass with the fix, STOP: revert your source change, and return BLOCKED naming the test, the assertion, and why — the owner must approve any existing-test edit.
- No server/ or shared/ file changes. No live action, no network calls, no server or bundle-host restart. Never git stash, never commit (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsLoadProjects.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/ui/jobsScreen.test.ts src/ui/jobsProjectFilter.test.ts src/ui/projectJobsRoute.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the red run and where its log is)
- Test result
- Unresolved issues
