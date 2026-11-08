TASK M63zzq-T1 (tier Mid, sonnet, ORDINARY_IMPLEMENTATION: new module + fixed step file + tests over the real kit; not mechanical)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzq-HARD-RULES.txt first.

Goal:
Add the server-owned TypeScript check menu: a catalogue module (data) and one fixed Cucumber step file defining every menu phrase, each step proven by tests over a project made from the TypeScript kit. Nothing in the job pipeline uses it yet (later tasks wire it in).

Relevant Requirements:
FR163 (1) and (6), AC161 (a), in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR163 starts at line 2368; read lines 2368-2433 in full). FR162 (jsx/DOM tsconfig settings, ~line 2338).

Acceptance Criteria:
- M63zzq-AC1: Over a project made from the TypeScript kit (createProject), each first-menu Then fails by assertion at the Then before what it checks is there and passes after it is added, run through runRedGate; each When records rather than throws (a missing file, a failing command); the fixed step file passes the kit's `bun run lint` and `bun run typecheck` with and without FR162's jsx/DOM settings; every catalogue phrase is defined exactly once in the file and every definition is in the catalogue; no catalogue example matches another entry's phrase.
- No existing test's expect line changes.

Design (decided; follow it; later tasks depend on these names):
1. New module server/src/jobs/checkMenu.ts (FR163 doc comment):
   export type MenuBlank = "path" | "package" | "script" | "text" | "command";
   export type MenuEntry = { keyword: "Given" | "When" | "Then"; phrase: string; meaning: string; example: string; blanks: MenuBlank[] };
     - phrase: the exact Cucumber expression, e.g. 'the file {string} contains {string}'.
     - example: the filled-in step text WITHOUT the keyword, e.g. 'the file "src/App.tsx" contains "export default"'.
     - blanks: one type per {string}, in order.
   export const TYPESCRIPT_MENU: readonly MenuEntry[]  — exactly the 14 first-menu entries of FR163 (1), in this order:
     Given 'the project folder has a package.json' [];
     When 'I read the project\'s package.json' [], 'I look at the project files' [], 'I run the project command {string}' [command];
     Then 'the file {string} exists' [path], 'the file {string} does not exist' [path], 'the file {string} contains {string}' [path,text],
          'the file {string} does not contain {string}' [path,text], 'package.json lists the package {string}' [package],
          'the package {string} is installed' [package], 'package.json has the script {string}' [script], 'the command succeeded' [],
          'the command failed' [], 'the command output contains {string}' [text].
     (Use the exact phrase strings from FR163 (1). Pick examples so no example matches another entry's phrase — note 'the file {string} exists' vs 'the file {string} does not exist' etc.; Cucumber expressions are anchored, so check with the real matcher.)
   export const MENU_STEP_FILE = "features/steps/ken-menu.steps.ts";   // path inside a job's working copy
   export function menuFor(language: string): readonly MenuEntry[] | undefined   // "typescript" -> TYPESCRIPT_MENU; anything else undefined (Python comes in a later milestone)
   export function menuStepFileContent(language: string): string | undefined   // reads the fixed file below (resolve relative to this module via import.meta.dir / fileURLToPath, not cwd); undefined for no menu
2. New fixed step file server/check-menu/typescript/ken-menu.steps.ts — kept OUT of the server's own typecheck (server/tsconfig.json includes only src/**; confirm it stays excluded and is not picked up by the server's lint/test globs). Rules (FR163 (1)): imports only `node:` modules and `@cucumber/cucumber`; every path resolved from process.cwd(); no temp folders, no mkdtemp, no package installs, no network; each step has a 120 s timeout ({ timeout: 120000 }); a When never throws (records results on the world: e.g. package.json parse result or error, file list, command exitCode/stdout/stderr or spawn error) and a later Then reports it; a Then fails only through node:assert with a message naming the step, its values and what was found. Then steps that need a When's result (the command ones) fail by assertion when no command was run. "lists the package" = dependencies or devDependencies; "is installed" = node_modules/<name>/package.json exists; "command output contains" checks stdout and stderr. The command When splits the blank on spaces and spawns without a shell (node:child_process spawnSync or similar, timeout 120000, cwd process.cwd()). Read how the kit's own steps / cucumber.json load step files (kits/typescript/features/steps, cucumber.json, package.json) and match that module style. The file must pass the kit's biome lint and tsc typecheck.
   You may start from the M63zzm partial build: `git show cb6abeab:server/src/jobs/setupChecks.ts` (SETUP_STEP_FILE_CONTENT) has package/file/command steps — read it, do not copy blindly.
3. Tests, new file server/src/jobs/checkMenu.test.ts (model the kit-project setup on server/src/jobs/redGate.test.ts — read it in full for createProject and runRedGate usage):
   - catalogue: every TYPESCRIPT_MENU phrase is defined exactly once in the fixed file and every Given/When/Then definition in the file is a catalogue phrase with the same keyword (parse the file's Given(/When(/Then( calls); blanks length equals the {string} count; no entry's example matches another entry's phrase (use @cucumber/cucumber-expressions as the server already does for step matching — find it with grep), and each example matches its own phrase.
   - over a createProject TypeScript-kit project with the fixed file copied to features/steps/ken-menu.steps.ts: for each Then, a feature whose scenario uses the needed Given/When and the Then fails at the Then by assertion before (runRedGate result shows the failure at the Then, an AssertionError, not undefined/pending/error), and passes after the checked thing is added (file created, text written, package listed in package.json, node_modules/<name>/package.json written by the test — no real install, script added, a command that succeeds/fails/prints). Group scenarios to keep runtime reasonable (one feature with many scenarios per run is fine).
   - each When records rather than throws: reading package.json when it is missing/unparsable, running a command that fails or does not exist -> the When step passes (status passed) and the following Then fails by assertion.
   - lint/typecheck: in the kit project run `bun run lint` and `bun run typecheck` with the menu file in place: both exit 0; then set tsconfig.json compilerOptions.jsx "react-jsx" and add "DOM" to lib (FR162) and run both again: exit 0. (If the kit needs node_modules for these, follow how redGate.test.ts / existing kit tests get dependencies — do not reach the network if existing tests do not.)
   Red -> Green -> Refactor: write the catalogue tests first and show they fail (module missing), then implement.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/redGate.ts and redGate.test.ts (runRedGate, createProject usage)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/scenarios.ts (step matching / cucumber-expressions usage, stepText ~line 458)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/packageInstall.ts (npm name pattern; for reference only)
- /Users/ryankenny/Projects/CodingHarnessv2/kits/typescript/ (biome.json, tsconfig.json, cucumber.json, package.json, features/steps)
- git show cb6abeab:server/src/jobs/setupChecks.ts (M63zzm partial build)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (new)
- server/src/jobs/checkMenu.test.ts (new)
- server/check-menu/typescript/ken-menu.steps.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Do not edit any existing file. Do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenu.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / CONTINUE with handoff path)
- Red evidence (the new tests' failure before the implementation)
- Unresolved issues
