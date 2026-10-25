TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — React Native screen wiring across two existing screens plus a small pure helper; oracle is partly structural (screens are .tsx and not bun-importable).

Goal:
FR89: on the Ken Code Projects screen every project row is tappable; tapping one opens the Jobs screen with the project passed as a route parameter. The Jobs screen reads that parameter and starts with M51zzza's project filter set to it, and preselects the project in the New job form only if it is ready. Opening Jobs from the ☰ menu (route "/jobs", no parameter) still starts on "All". Nothing is stored on the phone.

Relevant Requirements:
FR89 (.harness/requirements.md lines 917-921): On the Projects screen every project row is tappable. Tapping one opens the Jobs screen with FR90's filter set to that project; if the project is ready, it is also preselected in the New job form (only ready projects can take a job, FR65), otherwise nothing is preselected. Phone only; no server change.
FR90 (lines 922-929, already built in M51zzza): Opening Jobs from the ☰ menu always starts on "All"; the choice is not stored on the phone.

Design (follow it; small deviations are fine if you say why):
1. NEW pure module `mobile/src/ui/projectJobsRoute.ts` (imports `ProjectFilter` / `ALL_PROJECTS` / `newJobProjectAfterFilter` from "@/ui/jobsProjectFilter" as needed; types from "@shared/api"):
   - `export const JOBS_PROJECT_PARAM = "project";`
   - `export function jobsRouteForProject(name: string): { pathname: "/jobs"; params: { project: string } }` — returns `{ pathname: "/jobs", params: { project: name } }`.
   - `export function filterFromJobsParam(param: string | string[] | undefined): ProjectFilter` — undefined, "" or [] -> ALL_PROJECTS (null); a non-empty string -> that string; an array -> its first non-empty element, else null.
   - `export function newJobProjectFromRoute(current: string | null, param: string | string[] | undefined, projects: Project[]): string | null` — no param -> current unchanged; otherwise `newJobProjectAfterFilter(current, filterFromJobsParam(param), projects)` (ready -> name; not ready or unknown -> null).
2. `mobile/src/app/projects.tsx`: in `renderItem`, wrap each row in a `TouchableOpacity` (every row, whatever its status) with `testID={\`project-row-${item.name}\`}` and `onPress={() => router.push(jobsRouteForProject(item.name))}` using `useRouter` from "expo-router". Keep the row's existing look and the rest of the screen (create form, keyboard handling) unchanged.
3. `mobile/src/app/jobs.tsx`: read the parameter with `useLocalSearchParams<{ project?: string | string[] }>()`. KEEP `useState<ProjectFilter>(ALL_PROJECTS)` exactly as written and DO NOT call `setFilter(` inside the existing `useFocusEffect(...}, [mode])` body (existing test M51zzza-AC1 pins both). Instead, add a separate `useEffect` keyed on the parameter value that calls `setFilter(filterFromJobsParam(projectParam))`. Preselect: once the projects list has loaded for a given parameter value, set the New job project with `newJobProjectFromRoute(...)` exactly once per parameter value (track the last applied value in a `useRef`), so a later owner pick in the New job chips is not overwritten by a later poll/refocus. Nothing written to storage.
4. Tests (new files only):
   - `mobile/src/ui/projectJobsRoute.test.ts` (bun:test, fixture style as in mobile/src/ui/jobsProjectFilter.test.ts): jobsRouteForProject; filterFromJobsParam for undefined, "", "m52-ts", ["m52-ts"], []; newJobProjectFromRoute for a ready project -> its name, a not-ready project -> null, an unknown project -> null, no param -> current unchanged. Name tests with the criterion ids below.
   - `mobile/src/app-routing/projectToJobs.structure.test.ts` (same style as mobile/src/app-routing/jobsProjectFilter.structure.test.ts — read source text and assert): projects.tsx renderItem wraps each row in TouchableOpacity with the `project-row-` testID and onPress pushing `jobsRouteForProject(item.name)`, with no status condition around the tap; jobs.tsx imports and uses `useLocalSearchParams`, `filterFromJobsParam` and `newJobProjectFromRoute`, the param-driven `setFilter(filterFromJobsParam(` is outside the focus-effect body, `useState<ProjectFilter>(ALL_PROJECTS)` remains, and no AsyncStorage / setItem; `mobile/src/ui/headerMenu.ts`'s Jobs item route is exactly "/jobs" (no project parameter), so a ☰ menu open has no parameter and filterFromJobsParam(undefined) is null ("All").

Acceptance Criteria (each must have a named test):
- M51zzzb-AC1: every project row on Projects is tappable and tapping it opens Jobs with that project passed (structure test on projects.tsx + jobsRouteForProject unit test).
- M51zzzb-AC2: Jobs opened from a project tap starts filtered to that project, with that project preselected in New job when ready and nothing preselected when not (filterFromJobsParam + newJobProjectFromRoute unit tests + jobs.tsx structure test).
- M51zzzb-AC3: opening Jobs from the ☰ menu after a project tap still starts on "All" (headerMenu route has no parameter; filterFromJobsParam(undefined) === null; the filter state's initial value is still ALL_PROJECTS).
- M51zzzb-AC4: the focused tests below pass, including every existing one unchanged, and typecheck exits 0.

Relevant Files:
- mobile/src/app/projects.tsx, mobile/src/app/jobs.tsx
- mobile/src/ui/jobsProjectFilter.ts and its test (M51zzza filter logic)
- mobile/src/app-routing/jobsProjectFilter.structure.test.ts (existing structure test that pins jobs.tsx — must keep passing UNCHANGED)
- mobile/src/app-routing/keyboardHandling.test.ts, mobile/src/ui/screenLook.test.ts, mobile/src/ui/projectsScreen.test.ts (existing tests that read projects.tsx — must keep passing UNCHANGED)
- mobile/src/ui/headerMenu.ts (☰ menu routes; read only)
- mobile/src/app/conversations.tsx line ~93 (existing `router.push({ pathname, params })` pattern), mobile/src/app/chat.tsx line ~87 (`useLocalSearchParams` pattern)

Files Allowed To Change:
- mobile/src/ui/projectJobsRoute.ts (new)
- mobile/src/ui/projectJobsRoute.test.ts (new)
- mobile/src/app-routing/projectToJobs.structure.test.ts (new)
- mobile/src/app/projects.tsx
- mobile/src/app/jobs.tsx

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file at all. If an existing test fails because it pins the old behaviour and cannot pass with FR89 built, STOP: revert your screen change, and return BLOCKED naming the test, the assertion, and why — the owner must approve any existing-test edit.
- No server or shared/ file changes. No live action, no server restart.
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/projectJobsRoute.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/projectsScreen.test.ts src/ui/jobsProjectFilter.test.ts src/ui/jobsScreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
