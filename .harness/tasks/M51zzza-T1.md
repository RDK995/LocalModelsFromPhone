TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated pure functions with stated inputs and outputs, in a new file with a new test file.

Goal:
Add pure filter logic for the Ken Code Jobs screen's project filter (FR90) in a NEW file `mobile/src/ui/jobsProjectFilter.ts`, with a NEW test file `mobile/src/ui/jobsProjectFilter.test.ts`. No screen (.tsx) changes in this task; a later task wires it into `mobile/src/app/jobs.tsx`.

Relevant Requirements:
FR90 (.harness/requirements.md lines 922-929): The Jobs screen shows a row of choices above the job list: "All", then one per project in FR63's list as the Mac reports it. Choosing one shows only that project's jobs; the list keeps updating as before (the filter applies to what the Mac returns, on the phone). Opening Jobs from the menu always starts on "All"; the choice is not stored on the phone. When the chosen project has no jobs, the screen says so in words instead of showing an empty list. A job whose project is not in the Mac's project list appears only under "All". Choosing a ready project also preselects it in the New job form; the owner can still change that choice.

Exact interface to implement (export all of these; import types `JobView` and `Project` from "@shared/api" exactly as mobile/src/ui/jobsScreen.ts does):

```ts
/** The filter value: null means "All"; otherwise a project name. */
export type ProjectFilter = string | null;
export const ALL_PROJECTS: ProjectFilter = null;          // the starting value
export const ALL_PROJECTS_LABEL = "All";

export interface ProjectFilterChoice { label: string; project: ProjectFilter; testID: string }
/** "All" first (project null, testID "jobs-filter-all"), then one choice per project
 *  in the order given (label = project name, project = name, testID = `jobs-filter-${name}`).
 *  A project actually named "All" still gets its own separate choice with project "All". */
export function projectFilterChoices(projects: Project[]): ProjectFilterChoice[];

/** null -> every job unchanged, same order. A project name -> only jobs whose
 *  `project` equals that name AND that name is in `projects`; a filter naming a
 *  project not in `projects` returns []. Never mutates its input. */
export function filterJobsByProject(jobs: JobView[], filter: ProjectFilter, projects: Project[]): JobView[];

/** Sentence shown instead of an empty list when a chosen project has no jobs:
 *  returns `No jobs for ${filter} yet.` when filter is a project name and filteredCount is 0;
 *  returns null when filter is null ("All") or filteredCount > 0. */
export function noJobsForProjectMessage(filter: ProjectFilter, filteredCount: number): string | null;

/** What the New job form's selected project should become after the owner picks a filter.
 *  filter null ("All") -> current unchanged.
 *  filter names a project in `projects` whose state === "ready" -> that name.
 *  filter names a project that is not ready, or not in `projects` -> null (nothing preselected). */
export function newJobProjectAfterFilter(current: string | null, filter: ProjectFilter, projects: Project[]): string | null;
```

Acceptance Criteria (tests in mobile/src/ui/jobsProjectFilter.test.ts, test names prefixed with the criterion id):
- M51zzza-AC1: projectFilterChoices returns "All" first then one choice per project in the Mac's order (include a not-ready project; include an empty list -> only "All"); ALL_PROJECTS is null.
- M51zzza-AC2: filterJobsByProject with a project returns only that project's jobs; applying the same filter to a second, different jobs array (a later poll, e.g. one new job for that project and one for another) returns only that project's jobs from the second array; null returns all.
- M51zzza-AC3: noJobsForProjectMessage returns the sentence for a chosen project with 0 jobs, null for "All" and for count > 0; a job whose project is not in the projects list appears under null ("All") but under no project filter (including a filter equal to its unlisted project name).
- M51zzza-AC4: newJobProjectAfterFilter: ready project -> its name; not-ready project -> null; null filter -> current unchanged; the result is only a starting value (test: after preselecting "a", a later owner pick of "b" is just a plain value the caller sets — assert newJobProjectAfterFilter does not need to be called again, i.e. calling it with filter null and current "b" returns "b").

Relevant Files:
- mobile/src/ui/jobsScreen.ts (style, imports, `readyProjectChoices` uses `p.state === "ready"`)
- mobile/src/ui/jobsScreen.test.ts (test style: bun:test describe/it/expect; how JobView/Project fixtures are built — reuse that fixture style)
- shared API types imported as "@shared/api" (find the `Project` and `JobView` definitions to build valid fixtures)

Files Allowed To Change:
- mobile/src/ui/jobsProjectFilter.ts (new)
- mobile/src/ui/jobsProjectFilter.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Do not edit any existing file, including any existing test.
- Do not introduce dependencies.
- Do not weaken tests.
- No server file changes.
- Red -> Green -> Refactor: write the tests first, see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsProjectFilter.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
