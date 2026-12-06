TASK  M63zzs-T3 — JSON and function steps on the TypeScript check menu (FR165 (1), (2); AC163 (c), (d), (e))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new step code with tests over a kit project"

Goal:
Append 8 entries to TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts (after all existing entries; never change or reorder existing ones) and their definitions to server/check-menu/typescript/ken-menu.steps.ts:
- Then `the JSON file {string} has the key {string}` (blanks ["path","keypath"]): dotted path exists.
- Then `the JSON file {string} has {string} set to {string}` (["path","keypath","text"]): value at the path, as text (strings as-is, others JSON.stringify), equals the value.
- Then `the JSON file {string} has {string} including {string}` (["path","keypath","text"]): value at the path is an array holding an element whose text form equals the value.
  A missing file, a directory, or a file that is not plain JSON (JSON.parse fails — e.g. tsconfig with comments) fails by assertion with a message saying the file is not plain JSON (include the parse error).
- When `I call the function {string} in {string} with {string}` (["function","path","text"]): import the module from the working copy by a non-literal dynamic import, call the named export with the one text argument, await if it returns a promise; record the result or the thrown error; record "missing file"/"no such export"/"not a function" as errors. Never throws.
- When `I call the function {string} in {string} with no arguments` (["function","path"]): the same with no arguments.
- Then `the result is {string}` (["text"]): text form (strings as-is, objects/arrays JSON.stringify, undefined -> "undefined") equals the value.
- Then `the result contains {string}` (["text"]): text form contains it.
- Then `the call failed with a message containing {string}` (["text"]): the call threw (sync or rejected promise) and the message contains it.
  A result Then with nothing called, or when the When recorded an error (missing file / export, or the call threw), fails by assertion naming that error; `the call failed ...` with no call made, or when the call succeeded, fails by assertion saying so.
Each entry has a plain-words `meaning` and an `example` that matches its own phrase and no other menu phrase. Reset new state in the existing Before hook.
New test file server/src/jobs/checkMenuJsonFunction.test.ts following server/src/jobs/checkMenu.test.ts's pattern (createProject a TypeScript kit project into a tmpdir, copy menuStepFileContent("typescript") to MENU_STEP_FILE, runRedGate for fail-before / pass-after, direct cucumber run where the gate's own checks get in the way). Show:
 (c) JSON steps pass and fail over plain-JSON fixtures: tsconfig.json `compilerOptions.jsx` set to `react-jsx`, `compilerOptions.lib` including `DOM`, package.json `scripts.build` key present; each fails by assertion before (value absent/different) and passes after; a file that is not plain JSON fails by assertion saying it is not plain JSON.
 (d) function steps: an exported sync function with one text argument and an async one with none; `the result is` / `the result contains` pass and fail; a function that throws is reported through `the call failed with a message containing`; before the function/file exists each result Then fails by assertion naming the error.

Relevant Requirements:
FR165 (.harness/requirements.md lines 2450-2471), AC163 (c), (d), (e) (lines 3845-3852).

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (rules in its header comment; T2 just added render/page steps — follow their record-then-assert style)
- server/src/jobs/checkMenu.ts (blank types "keypath", "function" already exist)
- server/src/jobs/checkMenu.test.ts, server/src/jobs/checkMenuPage.test.ts (patterns; READ ONLY)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (append entries only)
- server/check-menu/typescript/ken-menu.steps.ts (append definitions; existing definitions unchanged)
- server/src/jobs/checkMenuJsonFunction.test.ts (new)

Constraints:
- Do NOT edit any existing test file. server/src/jobs/checkMenu.test.ts's "has the 14 first-menu entries in order" already fails because entries were appended — known and expected; leave it. Every other test there must still pass (single definition, unique examples, lint+typecheck of the fixed file with and without React settings).
- No shell, no network. Never run git stash/reset/checkout/restore/clean. Do not commit. Do not touch .harness/evidence. Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenu.test.ts && bun run typecheck
(Expected: checkMenu.test.ts shows exactly one failure, "has the 14 first-menu entries in order"; everything else passes.)

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
