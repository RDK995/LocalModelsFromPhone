TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — two small isolated pure functions with stated inputs and outputs, new files only, unit-tested.

Goal:
Add two pure helpers (plus two event-detail formatters) in a NEW file `server/src/jobs/taskPlanPlaceholder.ts`, with unit tests in a NEW file `server/src/jobs/taskPlanPlaceholder.test.ts`, built red -> green -> refactor. Nothing calls them yet (wiring is a later task).

Relevant Requirements:
FR173 (1) and (2) in .harness/requirements.md (lines 2676-2706); AC172 (a), (b) (lines 4078-4087).

Exact specification:

```ts
import type { PlannedTask } from "./taskPlan";
export const KIT_PLACEHOLDER_TEST = "kit-placeholder.test.ts";

/** FR173 (1) */
export function setPlaceholderTestFiles(tasks: PlannedTask[]): {
  tasks: PlannedTask[];
  changed: { index: number; from: string; to: string }[]; // index is 0-based position in tasks
};
```
- For each task: strip leading "./" (regex `/^(\.\/)+/`) from `test_file`. If the result is exactly `kit-placeholder.test.ts` AND `isConfigOnlyTask(task.files)` (from `./taskPlan`) is false AND the task has at least one file for which `isTestFile` (from `./taskGuards`, `export const isTestFile = (path: string): boolean`) is false, then:
  - take the FIRST such non-test file `f` (strip leading "./" from it too);
  - if `f` ends with `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` or `.cjs`: new test file = name with `.test` inserted before that extension (`src/main.tsx` -> `src/main.test.tsx`, `src/a.ts` -> `src/a.test.ts`);
  - otherwise: name with its last extension removed (if it has one in the final path segment) plus `.test.ts` (`index.html` -> `index.test.ts`, `public/x.svg` -> `public/x.test.ts`, `Makefile` -> `Makefile.test.ts`);
  - the returned task is a NEW object `{ ...task, test_file: <new>, unit_test_command: "bun test <new>" }`; record `{ index, from: <original test_file string as given>, to: <new> }`.
- Every other task is returned unchanged (same values). The input array and its task objects must NOT be mutated.

```ts
/** FR173 (2) */
export function addTsconfigForTsx(tasks: PlannedTask[], worktree: string): {
  tasks: PlannedTask[];
  added: number[]; // 0-based indexes of tasks that got tsconfig.json
};
```
- Read `<worktree>/tsconfig.json` (use `fs` sync reads; `existsSync`/`readFileSync`). If it is missing, or `JSON.parse` throws, or the parsed value is not a plain object (null/array/primitive): return the tasks unchanged and `added: []`.
- Let `co = parsed.compilerOptions` (treat missing / non-object as `{}`). The settings "cannot compile a .tsx" when `co.jsx` is undefined, OR `co.lib` is an array that has no string entry whose lowercase is exactly `"dom"`. (A lib that is absent is fine; `["ES2022", "DOM"]` contains dom.) If they CAN compile: unchanged, `added: []`.
- Otherwise every task that has a file ending in `.tsx` (after stripping "./") among `files`, and whose `files` does not already include `tsconfig.json` (compare after stripping "./"), is returned as a NEW object with `files: [...task.files, "tsconfig.json"]`; its index goes in `added`. Only `files` is inspected (not `test_file`). Each task gets tsconfig.json at most once. No mutation of the inputs.

```ts
export function testFileSetDetail(changed: { index: number; from: string; to: string }[]): string;
// one clause per change, joined by "; ", e.g. "task 1: kit-placeholder.test.ts -> src/main.test.tsx" (1-based task number)
export function tsconfigAddedDetail(added: number[]): string;
// e.g. "tsconfig.json added to task 1, task 3" (1-based)
```

Acceptance Criteria (tests must show each):
- `setPlaceholderTestFiles` turns `{files:["index.html"], test_file:"kit-placeholder.test.ts"}` into test_file `index.test.ts`, unit_test_command `bun test index.test.ts`; `{files:["src/main.tsx"], test_file:"kit-placeholder.test.ts"}` into `src/main.test.tsx` / `bun test src/main.test.tsx`; `"./kit-placeholder.test.ts"` is treated the same; a config-only task (e.g. files `["package.json"]`) with the placeholder test_file and a task with another test file (e.g. `src/a.test.ts`) are unchanged and not in `changed`; input not mutated.
- `addTsconfigForTsx` with a temp worktree whose tsconfig.json has no jsx adds tsconfig.json once to a task with `src/main.tsx`; with `{"compilerOptions":{"jsx":"react-jsx","lib":["ES2022"]}}` also adds; a task without a .tsx file gets nothing; a task already listing tsconfig.json gets no second copy and is not in `added`; missing tsconfig.json, unparsable tsconfig.json (e.g. `{ // comment`), and `{"compilerOptions":{"jsx":"react-jsx","lib":["ES2022","DOM"]}}` add nothing; jsx set with no lib adds nothing.
- The two detail formatters produce the formats above.

Relevant Files:
- server/src/jobs/taskPlan.ts (PlannedTask at lines 10-17; isConfigOnlyTask at 71-78)
- server/src/jobs/taskGuards.ts (isTestFile at line 52)
- server/src/jobs/taskPlanSharedScenario.test.ts (an example of a pure-helper test file in this folder, for style)

Files Allowed To Change:
- server/src/jobs/taskPlanPlaceholder.ts (new)
- server/src/jobs/taskPlanPlaceholder.test.ts (new)

Constraints:
- Follow existing repository patterns (bun:test, `import { describe, it, expect } from "bun:test"`; temp dirs via mkdtempSync(join(tmpdir(), ...)) and cleanup in afterAll).
- Do not change unrelated behaviour. Do not edit any existing file. Do not introduce dependencies.
- Do not weaken tests.
- Do not run the whole server suite (it exceeds shell limits). Run only the command under Tests, plus `cd server && bun run typecheck`, both in the foreground. No background commands, no polling loops, no sleep.
- Never git stash, reset, restore, checkout -- or clean. Do not commit. Leave other uncommitted files in the tree alone.
- Do not contact 127.0.0.1:7789.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanPlaceholder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
