TASK  M63zzs-T2 — render, read-page and page steps on the TypeScript check menu, over a fixture React project (FR165 (1), (2); AC163 (a), (b))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new step code with a runtime unknown (bun loading .tsx/.css inside the cucumber run) and a pinned dependency install"

Goal:
1. Pin react and react-dom at exactly 19.2.3 as server devDependencies: `cd server && bun add --dev --exact react@19.2.3 react-dom@19.2.3` (downloading from the npm registry is allowed — owner 2026-11-08). Commit-ready changes: server/package.json and server/bun.lock (if bun.lock exists; check `git -C server ls-files bun.lock bun.lockb`).
2. Append 7 entries to TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts (after the existing 14; never change or reorder the existing 14) and their step definitions to server/check-menu/typescript/ken-menu.steps.ts:
   - When `I render the component in {string}` (blanks ["path"]): import the file's default export from the working copy (process.cwd()) and draw it with the project's own `react` (createElement) and `react-dom/server` (`renderToStaticMarkup`), both loaded by a NON-LITERAL dynamic import resolved from the project folder (e.g. `await import(join(process.cwd(), "node_modules", "react-dom", "server.js"))` or via createRequire(join(cwd,"package.json")).resolve), so the step file needs no React types. Records the markup or the error (missing file, missing export, react/react-dom not installed, render throws). Never throws.
   - When `I render the component {string} in {string}` (blanks ["function", "path"]): the same with a named export.
   - When `I read the page {string}` (blanks ["path"]): records the file's text, or the error (missing file / directory).
   - Then `the page has an element {string}` (blanks ["tag"])
   - Then `the page has an element {string} with the text {string}` (blanks ["tag","text"]): some element with that tag whose text (tags removed, whitespace collapsed) contains the value.
   - Then `the page has an element {string} with the attribute {string} set to {string}` (blanks ["tag","attribute","text"]): attributes in any order, either quote style (also unquoted is fine), value compared after HTML-entity decoding of &amp; &quot; &#39; &lt; &gt;.
   - Then `the page contains the text {string}`: the whole page's text (tags removed, whitespace collapsed) contains it.
   Page Thens read the last render/read in the scenario (reset in the existing Before hook). With nothing rendered or read, or when the When recorded an error, the Then fails through node:assert with a message naming the step and the recorded error (e.g. "...: the component could not be rendered (Cannot find module ...)"). Plain regex/string HTML scanning is fine (no HTML parser dependency). Each entry needs a plain-words `meaning` and an `example` that matches its own phrase and NO other menu phrase (the existing catalogue test checks this with patternRegex).
   The blank types "tag", "attribute", "function" come from task T1 (already in checkMenu.ts as MenuBlank values).
3. A component that imports a .css file must render. Prove it with a fixture. If bun cannot import .css in the scenario run, the render step registers a no-op loader for style files (e.g. via `(globalThis as { Bun?: ... }).Bun?.plugin(...)` with a typed-local cast so the kit's typecheck still passes) — that is in scope.
4. New test file server/src/jobs/checkMenuPage.test.ts, following server/src/jobs/checkMenu.test.ts's pattern (createProject a TypeScript kit project into a tmpdir, copy menuStepFileContent("typescript") to MENU_STEP_FILE, run features via runRedGate and/or the direct cucumber call shown there). Make the fixture a React project by symlinking (or copying) the server's node_modules/react and node_modules/react-dom into the fixture's node_modules (no network in the test), and set tsconfig `compilerOptions.jsx` = "react-jsx" if bun needs it. Show:
   (a) src/App.tsx default-exporting a component with a <header>, an <input type="text"> and a <button type="submit"> (e.g. header text "Greeter"): the render step passes `the page has an element "header"`, `the page has an element "header" with the text "Greeter"`, `the page has an element "input" with the attribute "type" set to "text"`, `the page has an element "button" with the attribute "type" set to "submit"`, and `the page contains the text ...`; the named-export form passes too.
   (b) before the file exists, with a missing export, and with react-dom missing from the fixture's node_modules, each page Then fails by assertion naming the recorded error (runRedGate returns { ok: true } meaning every scenario failed at a Then by assertion — see how checkMenu.test.ts uses it; or run cucumber directly and check for AssertionError and the error text, and that no step errored in a When).
   (c) a component importing "./App.css" renders.
   (d) `When I read the page "index.html"` over `<div id="root"></div>` passes `the page has an element "div" with the attribute "id" set to "root"` and fails by assertion before the file exists.
   (e) a page Then with nothing rendered or read fails by assertion.
   Remove the tmpdir in afterAll.

Relevant Requirements:
FR165 (.harness/requirements.md lines 2450-2471), AC163 (a), (b) (lines 3845-3852), FR163 (1) append-only and step rules (around lines 2370-2390).

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (header comment states its rules: imports only node: modules and @cucumber/cucumber; When never throws; Then reports through node:assert)
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenu.test.ts (pattern; READ ONLY)
- server/src/jobs/redGate.ts, server/src/jobs/createProject.ts
- kits/typescript/ (the kit's tsconfig, lint config, cucumber config)

Files Allowed To Change:
- server/package.json, server/bun.lock (or bun.lockb)
- server/src/jobs/checkMenu.ts (append entries only)
- server/check-menu/typescript/ken-menu.steps.ts (append definitions; small shared helpers OK; existing definitions unchanged)
- server/src/jobs/checkMenuPage.test.ts (new)
- server/test-fixtures or a fixtures folder under server/src/jobs/ if you prefer files over inline strings (new files only)

Constraints:
- Do NOT edit any existing test file. server/src/jobs/checkMenu.test.ts has a test "has the 14 first-menu entries in order" that will FAIL once entries are appended — that is expected and known; leave it alone and do not try to work around it. Every OTHER test in checkMenu.test.ts must still pass (single definition per phrase, examples unique, lint and typecheck of the fixed file with and without React settings).
- The fixed step file must pass the kit's lint and typecheck with and without jsx react-jsx + DOM lib (checkMenu.test.ts's last-but-one describe runs this).
- No shell in steps; no network in tests. Never run git stash/reset/checkout/restore/clean. Do not commit. Do not touch .harness/evidence.
- Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuPage.test.ts src/jobs/checkMenu.test.ts && bun run typecheck
(Expected: checkMenu.test.ts shows exactly one failure, "has the 14 first-menu entries in order"; everything else passes.)

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
