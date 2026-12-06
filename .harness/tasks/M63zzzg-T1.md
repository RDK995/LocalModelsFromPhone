TASK M63zzzg-T1 — pure helpers: every quoted file path a scenario names, and placing each scenario on a task that can reach its files

Tier: Cheap (haiku). Routing: tier cheap, model haiku, reason_code BOUNDED_LOW_RISK — small isolated pure functions with stated inputs and outputs and named unit tests; no wiring into the job runner (that is T2).

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (TypeScript, Bun; server code under server/).

Goal:
(A) In server/src/jobs/settledCommandScenarios.ts add and export, beside `givenFilePaths` (lines ~45-61):

```ts
/** FR177 (1): the quoted project file paths named in every step (Given, When and Then) of a scenario, in order, without repeats. */
export function scenarioFilePaths(scenario: Pick<ProposedScenario, "given" | "when" | "then">): string[];
```
Same detection as givenFilePaths: a quoted word ("...", '...' or “...”) or, for a library-phrase step, each of its args; counted when it has no whitespace, is not empty, does not contain "://", and contains "/" or ends in a file extension (/\.[A-Za-z][A-Za-z0-9]*$/). Refactor so both functions share one private per-step collector if you like, but `givenFilePaths`'s behaviour and signature MUST stay exactly the same (its existing tests in server/src/jobs/settledCommandScenarios.test.ts must pass untouched).

(B) Create server/src/jobs/taskPlanScenarioFiles.ts (follow the style of server/src/jobs/taskPlanPlaceholder.ts) exporting exactly:

```ts
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";
export type ScenarioMove = { scenario: string; from: number; to: number; path: string }; // from/to 1-based task numbers; path = the unreachable path that caused the move (first such path)
export type FileAdded = { task: number; path: string }; // task 1-based
/** FR177 (2)-(4). Pure apart from reading whether a path exists in `worktree`; never mutates `tasks` or `scenarios`. */
export function placeScenariosWhereTheirFilesAre(
  tasks: PlannedTask[],
  scenarios: readonly Pick<ProposedScenario, "name" | "given" | "when" | "then">[],
  worktree: string,
): { tasks: PlannedTask[]; moved: ScenarioMove[]; added: FileAdded[] };
/** e.g. `Scenario "A" moved from task 1 to task 2 (it needs src/App.tsx); Scenario "B" moved from task 1 to task 2 (it needs src/App.tsx)` */
export function scenarioMovedDetail(moved: readonly ScenarioMove[]): string;
/** e.g. `src/foo.ts added to task 1; src/bar.ts added to task 2` */
export function filesAddedDetail(added: readonly FileAdded[]): string;
```

Rules for placeScenariosWhereTheirFilesAre (paths always compared with leading "./" stripped, as stripDotSlash in taskPlanPlaceholder.ts):
1. A task's scenarios are names (strings). Look each up by name in `scenarios`; a name with no matching scenario is left exactly where it is.
2. A path is reachable for task N (0-based i) when it is in the files of task i, in the files of any earlier task (j < i), or `existsSync(join(worktree, path))` is true.
3. For a scenario on task i with unreachable paths: if any unreachable path is listed in the files of a later task (j > i), remove the scenario from task i and add it to the LAST later task listing any such unreachable path (append it to that task's scenarios unless already there). Record one ScenarioMove {scenario, from: i+1, to: j+1, path: the first unreachable path that the target task lists}.
4. Each unreachable path that NO task lists is added to the files of the task that carries the scenario after step 3 (task i if it did not move, else the target task), unless already there; record one FileAdded per (task, path) added. A path is added at most once per task.
5. When every path is reachable for every scenario, return tasks deep-equal to the input and empty `moved` and `added`.
6. Never mutate the input arrays or task objects (copy tasks/arrays you change).
Decide all moves against the INPUT plan's files (process tasks in order; a scenario moved into a later task is not reconsidered).

Relevant Requirements:
FR177 (1)-(4); AC176 (a)-(d). Read .harness/requirements.md lines 2820-2850 and 4264-4273.

Acceptance Criteria:
- M63zzzg-AC1: The all-steps path helper returns the quoted project file paths from Given, When and Then steps (including library-phrase arguments) and skips words with spaces, `://`, or no `/` and no extension; givenFilePaths' existing results are unchanged (AC176 (d), FR177 (1)).
- M63zzzg-AC2: The pure placement helper on run el70k7's plan (task 1 index.html, src/main.tsx, tsconfig.json with both scenarios naming src/App.tsx; task 2 src/App.tsx, tsconfig.json, no scenarios) moves both scenarios to task 2 and reports both moves naming src/App.tsx; a path no task lists and the worktree lacks is added to its task's files and reported; a plan whose paths are all reachable (own task, earlier task, or in the worktree) comes back unchanged with nothing reported; the input is not mutated (AC176 (a)-(c), FR177 (2)-(4)).

Unit tests required (bun:test; each test name contains its criterion id):
- New tests appended to server/src/jobs/settledCommandScenarios.test.ts (do NOT change existing tests there) for scenarioFilePaths, named "M63zzzg-AC1 ...": paths found in a Given, a When and a Then new_step; a library-phrase step's args counted (e.g. phrase `the file {path} exists`, args ["src/App.tsx"]); words with spaces, containing "://", and with no "/" and no extension (e.g. "hello") are skipped; repeats appear once; and one test that givenFilePaths on a scenario with paths only in When/Then still returns [] (unchanged behaviour).
- New file server/src/jobs/taskPlanScenarioFiles.test.ts, names "M63zzzg-AC2 ...", using a temp dir (mkdtempSync under os.tmpdir()) as worktree:
  * el70k7 plan: task 1 files ["index.html","src/main.tsx","tsconfig.json"] scenarios ["App renders a page header with a title","Entry point and App component files exist"]; task 2 files ["src/App.tsx","tsconfig.json"] scenarios []; both scenarios' steps quote "src/App.tsx" (e.g. Then `the file "src/App.tsx" exists`); empty worktree → task 1 scenarios [], task 2 scenarios both names; moved has 2 entries {from:1,to:2,path:"src/App.tsx"}; added []; scenarioMovedDetail gives exactly `Scenario "App renders a page header with a title" moved from task 1 to task 2 (it needs src/App.tsx); Scenario "Entry point and App component files exist" moved from task 1 to task 2 (it needs src/App.tsx)`.
  * unlisted path: scenario on task 1 naming "src/extra.ts" which no task lists and the worktree lacks → task 1 files gain "src/extra.ts"; added [{task:1,path:"src/extra.ts"}]; filesAddedDetail `src/extra.ts added to task 1`.
  * all reachable, three variants: path in own task's files; path in an earlier task's files (scenario on task 2, path on task 1); path absent from all tasks but the file exists in the worktree (write it first) → tasks deep-equal input, moved [], added [].
  * "./src/App.tsx" in a step matches "src/App.tsx" in files.
  * input not mutated: deep-clone the input with structuredClone before calling, assert input deep-equals the clone afterwards (for the el70k7 and unlisted cases).
  * a scenario name not found in `scenarios` stays where it is.

Relevant Files (read; style references):
- server/src/jobs/settledCommandScenarios.ts (stepText, givenFilePaths)
- server/src/jobs/taskPlanPlaceholder.ts (style, stripDotSlash, existsSync/join use)
- server/src/jobs/taskPlan.ts (PlannedTask type; gateSharedScenariosLate ~line 239 as a pattern — do NOT change it)
- server/src/jobs/scenarios.ts (ProposedScenario, Step types)
- server/src/jobs/settledCommandScenarios.test.ts, server/src/jobs/taskPlanPlaceholder.test.ts (test style)

Files Allowed To Change:
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/settledCommandScenarios.test.ts (append new tests only)
- server/src/jobs/taskPlanScenarioFiles.ts (new)
- server/src/jobs/taskPlanScenarioFiles.test.ts (new)

Constraints:
- Red -> Green -> Refactor: write the tests first, see them fail, then implement.
- Existing tests' assertions unchanged: no existing `expect(` line may change or be removed in any existing test file.
- Do not change validatePlan, gateSharedScenariosLate, the file guard, any prompt, or jobs.ts. No new dependencies.
- Never git stash/reset --hard/checkout -- <path>/restore/clean; there are others' uncommitted changes in the tree — leave them alone. Do not commit. Do not touch .harness/. Never push. Never switch branch. Never contact 127.0.0.1:7789; never use launchctl. Never copy tokens anywhere.
- Run tests in the foreground with a timeout; never background a command; no polling loops; no full test suite.

Tests (foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanPlaceholder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
