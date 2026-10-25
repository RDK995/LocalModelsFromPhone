# M52-T4 diagnosis: Jobs opened by tapping a project shows no project choices and refuses Create (2026-10-25)

Read-only. Nothing restarted, no project or job created/changed, GET requests only. Code at HEAD 4861e3d (mobile/ unchanged since b73685d).

CLASS: GAP_WITHIN_REQUIREMENTS
ROOT-CAUSE: mobile/src/app/jobs.tsx:93-100 calls `client.listProjects()` synchronously right after `poller.start()` (jobs.tsx:92), before the poller's async `load` has run `await getToken()` / `client.setToken(token)` (jobs.tsx:77-78). The Jobs screen's own client (jobs.tsx:58, a fresh `createAPIClient()` per screen instance) therefore sends GET /v1/projects with no Authorization header (api/client.ts:317-319 adds it only when a token is set) -> server 401 -> `UnauthorizedError` (api/client.ts:434-435) -> silently swallowed by `.catch(() => {})` (jobs.tsx:98-100). `projects` stays `[]` (jobs.tsx:62) for the whole visit, because the fetch is never repeated while the screen stays focused.

## Owner report
- Owner, verbatim: "All worked out until I've tried to add a job. Then it was select a project first, even thought I got to the job by clicking on the project".
- Screenshot `owner-session-2026-10-25-redo/04-0642-jobs-from-m52-ts-tap-no-project-chips-pick-a-project-first-FR89-FAIL.png`: Jobs screen (back "Projects"), filter row has only "All", text "No jobs for m52-ts yet.", New job shows no project chips, Create -> "Pick a project first.".
- Screenshot `owner-session-2026-10-25-redo/02-0640-projects-list-no-name-warning-FR91-ok.png`: Projects lists m51-ts, m51-py, m52-ts (ready) - the Projects screen's fetch works.

## Code trace (file:line)
Project-tap path:
1. projects.tsx:138 `router.push(jobsRouteForProject(item.name))` -> ui/projectJobsRoute.ts:11-13 `{ pathname: "/jobs", params: { project: name } }`. A new Jobs screen instance is pushed.
2. jobs.tsx:58 `clientRef = useRef(createAPIClient())` - a new APIClient with no token (api/expoFetchClient.ts:45-49). The Projects screen's client (projects.tsx:44, token set at projects.tsx:57-58 before `loadProjects`) is a different object; nothing shares the token.
3. Focus effect jobs.tsx:70-106: `poller.start()` (jobs.tsx:92) -> ui/jobsScreen.ts:573-578 -> `tick` -> `opts.load()` (jobsScreen.ts:560) which first `await getToken()` (jobs.tsx:77; getToken is SecureStore `getItemAsync`, api/token.ts:35-37, async). Control returns to the effect at that await, and jobs.tsx:93-94 `client.listProjects()` runs immediately - token still unset.
4. api/client.ts:450-462: GET `/v1/projects` with `this.getHeaders()`, which omits Authorization when no token (client.ts:317-319). Server answers 401 (see "Projects response shape": no-token GET -> http 401 `{"error":"unauthorized",...}`). client.ts:434-435 throws `UnauthorizedError`.
5. jobs.tsx:98-100 `.catch(() => { // The job list's own error line reports an unreachable Mac. })` swallows it; no error shown. `projects` stays `[]`.
6. Meanwhile the poller's `load` finishes `setToken` and `listJobs()` succeeds (jobs.tsx:78-79), so jobs load and no `jobs-error` shows - consistent with the screenshot showing no error line.
7. Param effect jobs.tsx:109-111 sets `filter = "m52-ts"` from the route param - independent of `projects`.
8. Render with `projects = []`:
   - Filter row jobs.tsx:176 `projectFilterChoices([])` -> only "All" (ui/jobsProjectFilter.ts:21-26). Matches screenshot 04.
   - Rows jobs.tsx:150 `filterJobsByProject(jobs, "m52-ts", [])` -> `[]` because m52-ts is "not in projects" (jobsProjectFilter.ts:31); jobs.tsx:151 `noJobsForProjectMessage("m52-ts", 0)` -> "No jobs for m52-ts yet." (jobsProjectFilter.ts:36-39). This is why the sentence appears while the chips are missing: it is driven by the route param, not the project list. (m52-ts also truly has 0 jobs, readiness-T3.md "Jobs/projects before", but the sentence would show even for a project with jobs.)
   - New job chips jobs.tsx:149 `readyProjectChoices([])` -> `[]` (ui/jobsScreen.ts:82-84), so jobs.tsx:240 renders no chips. Matches screenshot 04.
   - Preselect effect jobs.tsx:115 returns early on `projects.length === 0`, so `project` stays `null` (jobs.tsx:64).
9. Create: jobs.tsx:123 `submitNewJob(client, null, request)` -> ui/jobsScreen.ts:96 returns `NEW_JOB_NO_PROJECT_MESSAGE` = "Pick a project first." (jobsScreen.ts:86). Matches screenshot 04.

Candidates ruled out:
- "Never fetched on Jobs": ruled out - it is fetched (jobs.tsx:93-94), just unauthenticated.
- "Filtered to ready only / wrong shape": ruled out - the filter row uses all projects (jobsProjectFilter.ts:24); the live response shape `{projects:[{name,folder,language,state}]}` matches `ProjectsResponse.projects` read at client.ts:463-464 and the `name`/`state` fields used at jobsProjectFilter.ts:24,45 and jobsScreen.ts:83.
- "Picker hidden when list empty": true as a mechanism (jobs.tsx:240 maps an empty array) but it is a symptom, not the cause.
- "Expo Router param/stack": the param works (sentence names m52-ts); the push only matters in that it creates a fresh tokenless client.
- "Stale bundle": ruled out - served bundle contains this exact effect (see Live bundle check).
- Introduced by: the race dates from M49 (23fab1a, 2026-10-10): `git show 23fab1a:mobile/src/app/jobs.tsx` has `getToken`/`setToken` inside the poller load (lines 57-58), `poller.start()` at 72 and `.listProjects()` at 74. M51zzza/M51zzzb did not create it; they made more of the screen depend on `projects`.

(b) ☰ menu path: ui/headerMenu.ts:24 route "/jobs", HeaderMenuView.tsx:60 `router.push(route)` - also pushes a fresh Jobs instance with a fresh tokenless client, through the same focus effect (jobs.tsx:70-106). From code, the menu path has the same failure: only "All" in the filter row, no New job chips, "Pick a project first." on Create. (Without a param the filter is All, so the list itself shows all jobs and no wrong sentence.) Code also predicts the chips appear after the screen loses and regains focus while mounted (e.g. open a job, come back): `useFocusEffect` re-runs and the same client now holds the token from the first poll. Cannot settle without the phone: that the menu path actually fails live, and that the come-back-from-a-job recovery happens (both are code predictions; also whether a very fast SecureStore read could ever win the race - by JS semantics it cannot, since `await` always yields before `listProjects()` is called).

## Why tests missed it
No mobile test renders a screen: screens are .tsx and "not bun-importable" (comment at app-routing/projectToJobs.structure.test.ts:2-3 and jobsProjectFilter.structure.test.ts:2-3); the mobile package has no component renderer. The tests that claim FR89/FR90:
- ui/jobsProjectFilter.test.ts (M51zzza-AC1..AC4, 14 tests: describes at :45, :74, :107, :126): pure functions `projectFilterChoices`, `filterJobsByProject`, `noJobsForProjectMessage`, `newJobProjectAfterFilter`, always called with a hand-made non-empty project array. Never touches fetch, token or jobs.tsx.
- ui/projectJobsRoute.test.ts (M51zzzb-AC1..AC3, :19-56): pure `jobsRouteForProject`, `filterFromJobsParam`, `newJobProjectFromRoute` with a hand-made `[ready("m52-ts"), ...]` list (:40).
- app-routing/jobsProjectFilter.structure.test.ts (M51zzza-AC1..AC4, :17-46): substring checks on jobs.tsx source (e.g. `projectFilterChoices(` present, `toJobRows(filterJobsByProject(jobs, filter, projects))` present, `setFilter(` absent from the focus body). Nothing checks how `projects` is loaded or that the token is set first.
- app-routing/projectToJobs.structure.test.ts (M51zzzb-AC1..AC3, :21-53): substring checks that the row pushes `jobsRouteForProject(item.name)`, that jobs.tsx imports `useLocalSearchParams` / `filterFromJobsParam` / `newJobProjectFromRoute`, and that the menu route has no parameter.
- app-routing/jobsScreens.structure.test.ts (M49 and later, e.g. :23, :40): source-text checks of the poll and actions; no check of listProjects ordering.
- The live path that fails is: fresh client -> listProjects before setToken -> 401 -> swallowed. Every test above supplies `projects` directly (pure tests) or reads source text (structure tests); none executes the focus effect, so none can see an unauthenticated request. `bun test` of the four FR89/FR90 files: 29 pass, 0 fail, exit 0.
- Also: projectsScreen.test.ts:87-100 tests `loadProjects` with a fake client that does not care about tokens, so the token-before-fetch rule is untested for every screen.

## Live bundle check
Evidence file: redo-bundle-check.log (bundle not saved).
- `curl -sS --max-time 180 -H 'expo-platform: ios' http://127.0.0.1:8081/` -> http 200, curl exit 0, manifest createdAt 2026-10-25T06:46:30.231Z, launchAsset host `ryans-mac-studio.tailc3648a.ts.net:8081`.
- `curl -sS --max-time 180 <launchAsset url>` -> http 200, curl exit 0, 4044838 bytes (same size as bundle-check-T3.log).
- Counts: "Pick a project first" 1, "No jobs for " 1, "jobs-filter-all" 2, "jobs-filter-" 4, "job-project-" 1, "listProjects" 3, "filterFromJobsParam" 6, "newJobProjectFromRoute" 4, "preselectedFor" 3, "readyProjectChoices" 4, ".listProjects().then" 1.
- Matching context (redo-bundle-check.log): the served Jobs focus effect is
  `load: async () => { var token = await (0, _apiSecureStoreToken.getToken)(); if (token) client.setToken(token); return client.listJobs(); }, ... poller.start(); client.listProjects().then(list => { if (active) setProjects(list); }).catch(() => { ... });`
  - the same order as jobs.tsx:75-100. The served bundle contains the code diagnosed, bug included.

## Projects response shape
- No token: `curl -sS --max-time 30 http://127.0.0.1:7789/v1/projects` -> http 401, curl exit 0, body `{"error":"unauthorized","message":"Invalid or missing bearer token"}`. This is what the Jobs screen's first listProjects call receives.
- With bearer from ~/.phone-models/token (not printed): same URL -> http 200, curl exit 0, saved to redo-projects-now.json (`grep -cF <token>` -> 0):
  `{"projects":[{"name":"m51-ts",...,"language":"typescript","state":"ready"},{"name":"m51-py",...,"language":"python","state":"ready"},{"name":"m52-ts","folder":"/Users/ryankenny/Projects/ken-code/m52-ts","language":"typescript","state":"ready"}]}`
- Matches what jobs.tsx expects: client.ts:463-464 returns `body.projects`; fields `name` and `state` used at jobsProjectFilter.ts:24,45 and jobsScreen.ts:83. Shape is not the problem.

## Class
GAP_WITHIN_REQUIREMENTS.
- For: FR89 (requirements.md:917-921) and FR90 (:922-929) are clear and consistent: one chip per project "as the Mac reports it" and a ready tapped project preselected. The Mac does report them (200 with 3 ready projects). The app fails them because of a defect in jobs.tsx:93-100 (unauthenticated fetch + swallowed error).
- Against NEEDS_REQUIREMENT_CHANGE: nothing in FR63/FR65/FR89/FR90 is contradictory; the fix needs no rule change.
- Against ENVIRONMENT: the served bundle holds the current code (Live bundle check), the server answers correctly with a token, and the bug is reproducible from the source by reasoning alone. Restarting or reloading would not change it.

## Smallest fix (not made)
In jobs.tsx's focus effect, set the token before asking for projects, e.g. replace jobs.tsx:93-100 with
`getToken().then((token) => { if (token) client.setToken(token); return client.listProjects(); }).then((list) => { if (active) setProjects(list); }).catch(() => {});`
For testability, put that sequence in a pure helper in ui/jobsScreen.ts (e.g. `loadProjectsWithToken(client, getToken)` returning the list or a failure) and call it from jobs.tsx. Optional, not required by FR89/FR90: re-fetch projects when they failed (e.g. on each poll while `projects` is empty) and stop silently swallowing a non-network error. Phone only; no server change.

## Reproducing test
Smallest red-before-green test (bun, pure .ts, no renderer needed):
- New test in ui/jobsScreen.test.ts (or a new file) for the helper: a fake client whose `listProjects` rejects with `UnauthorizedError` unless `setToken` was called first (mirrors the server's 401), and a fake `getToken` that resolves "t" asynchronously. Assert the helper resolves to the three ready projects and that `setToken("t")` happened before `listProjects` was called. Red today because no such helper exists and the current sequence (listProjects before the awaited token) would hit the reject.
- Plus a structure assertion in a NEW test (app-routing) that jobs.tsx's focus body loads projects only through that helper (i.e. contains no bare `client.listProjects()` / `.listProjects()` call) - red today against jobs.tsx:93-94.
- A test that literally renders jobs.tsx with a fake fetch would be closest to the live path, but the mobile package has no renderer and screens are not bun-importable (structure test headers :2-3); adding one would be a new dependency.

## Existing-test edits needed
None expected. No existing test references `listProjects` or `getToken` in jobs.tsx (grep of src/app-routing/*.test.ts and src/ui/*.test.ts: only projectsScreen.test.ts:87-100, which tests `loadProjects` and is unaffected). The FR89/FR90 structure tests check focus-body text only for absence of `setFilter(`/`filterFromJobsParam`/`filterJobsByProject` and presence of `setJobs(r.value.jobs)` (jobsProjectFilter.structure.test.ts:24,32-33; projectToJobs.structure.test.ts:40-41), all of which the fix keeps. If the fix instead moved the preselect or filter wiring, those FR89/FR90 tests could need edits, which need the owner's OK; the smallest fix above avoids that.
