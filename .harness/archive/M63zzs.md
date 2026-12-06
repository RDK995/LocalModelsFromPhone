## M63zzs — The menu gains page, JSON and function checks, so a React screen is checked by its rendered header, text input and submit button, and a small tool by what its function returns

Status: DONE

### Outcome

FR165 (AC163). Same owner decision as M63zzq. App code: the fixed step file and its catalogue (server/src/jobs/checkMenu.ts), plus test fixtures. Evidence base (2026-11-08 survey of the 19 runs' job JSON, `proposals[].feature` and step_definitions replies): about 295 distinct phrasings, rewritten every run; categories: source text/imports about 75, package.json about 63, "rendered" header/input/button/root about 56 (all but one a regex over source text; reviewers objected repeatedly, e.g. runs h0kv01, w2iwb1, 0yexq1, 0rzj0n), command exit about 52, file existence about 18, dist output about 13, server/HTTP about 9 (always removed as untestable); one react-test-renderer attempt (run xf39d4). Steps (FR165 (1)): render default / named export via the project's react and react-dom/server renderToStaticMarkup (non-literal import, no React types needed), read an HTML page, page element / element text / element attribute / page text Thens, JSON key / value / array-including Thens, call a function with one text argument or none and result / result contains / call failed Thens. Risks: bun importing a component that imports a .css file during the scenario run (proven by a fixture; if bun cannot, the render step must register a no-op loader for style files and that is part of this milestone); fixture React copies (pin react and react-dom as server devDependencies at the mobile app's version, 19.2.3, installed from the npm registry when not in the local bun cache (owner 2026-11-08: "We should allow downloads of new software that is needed"), and link them into the fixture project). Signals: none (one subsystem; about 3 production files: the step file, checkMenu.ts, server/package.json; 3-4 worker tasks; one outcome).

Owns: FR165. Traces to: FR165, AC163, FR163, FR162, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzs.md — RECORDED; 7 of 14 files attributed, C16, C9 observed, 0 edges; 1 claim mismatch: C9 observed but not claimed (from the uncommitted, unrelated server/scripts/e2e-runner-package.test.ts in the working tree, not in the milestone's commits)

### Acceptance Criteria

- [x] **M63zzs-AC1**: Over a fixture React project, `When I render the component in "src/App.tsx"` (and the named-export form) of a component with a header, a text input and a submit button passes `the page has an element "header"`, `... with the text ...`, `the page has an element "input" with the attribute "type" set to "text"`, `the page has an element "button" with the attribute "type" set to "submit"` and `the page contains the text ...`; before the file exists, with a missing export, or with react-dom missing, each page Then fails by assertion naming the recorded error; a component importing a CSS file renders (AC163 (a), FR165 (1), (2)).
- [x] **M63zzs-AC2**: `When I read the page "index.html"` over an HTML file with `<div id="root">` passes `the page has an element "div" with the attribute "id" set to "root"` and fails by assertion before the file exists; the JSON steps pass and fail over plain-JSON fixtures (tsconfig.json `compilerOptions.jsx` set to `react-jsx`, `compilerOptions.lib` including `DOM`, package.json `scripts.build`) and fail by assertion saying a file is not plain JSON (AC163 (b), (c), FR165 (1), (2)).
- [x] **M63zzs-AC3**: The function steps call an exported function with one text argument and with none (sync and async), pass and fail `the result is` / `the result contains`, and report a thrown error through `the call failed with a message containing`; before the function exists each result Then fails by assertion naming the error (AC163 (d), FR165 (1)).
- [x] **M63zzs-AC4**: The new blanks (tag, attribute, key path, function name) are checked by code as FR163 (2) with reasons naming scenario, step and blank; every new step keeps M63zzq-AC1's lint, typecheck (with and without FR162's React settings), single-definition and no-clash checks; the menu stays append-only (every first-menu phrase still defined unchanged) (AC163 (e), FR165 (1), FR163 (1)).
- [x] **M63zzs-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck and the focused menu tests pass with counts recorded (AC163 (f), FR165 (4)).

### Baseline

ff38b21eedede594c49b467512a5f96db51ad63a on m63zzs-page-json-function-checks

### Evidence

- T1 tag/attribute/keypath/function blanks — Cheap, attempt 1, PASS; commit c31d1b7e; verifier: checkMenuBlanks + checkMenuProposal 36 pass 0 fail, typecheck 0 (.harness/evidence/M63zzs-T1-verifier.log).
- T2 render, read-page and page steps; react/react-dom 19.2.3 exact devDependencies (server/bun.lock new) — Mid (ORDINARY_IMPLEMENTATION), attempt 3, accepted; commit 18509f6d; verifier: checkMenuPage + checkMenu 19 pass 1 fail (only the known 14-entry catalogue test), typecheck 0; CSS import renders via a no-op Bun.plugin style loader (.harness/evidence/M63zzs-T2-verifier.log).
- T3 JSON and function steps — Mid (ORDINARY_IMPLEMENTATION), attempt 3, accepted; commit 3edd2116; verifier: checkMenuJsonFunction 6/0; checkMenuPage + checkMenuBlanks + checkMenuProposal 44/0; checkMenu 1 fail (same known test); typecheck 0; every Then in the fixed file passes lintThenAssertionsTs (.harness/evidence/M63zzs-T3-verifier.log).
- T4 first-menu test becomes a prefix check (owner OK db89c322) — Cheap, attempt 1, PASS; commit 079de6c4; only server/src/jobs/checkMenu.test.ts changed: title, `TYPESCRIPT_MENU.slice(0, 14)` on the phrase assertion (14 phrases and order unchanged), added `expect(TYPESCRIPT_MENU.length).toBeGreaterThanOrEqual(14)`; other expects unchanged; verifier: checkMenu.test.ts 12/0, focused set 70 pass 0 fail, typecheck exit 0 (.harness/evidence/M63zzs-T4-verifier.log).

### Validation

- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/featurePlanMenu.test.ts src/http/jobsCheckMenu.test.ts && bun run typecheck` (after T4: 70 pass, 0 fail, typecheck exit 0). AC5 note: the only changed expect line in existing test files since Baseline is the owner-approved prefix check in checkMenu.test.ts (db89c322, T4).

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF (T2, T3 Mid), diff ff38b21e..469d7a4d, full milestone scope; AC1-AC5 all PASS (AC5 judged with owner OK db89c322); findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; focused 7 files 70 pass 0 fail, typecheck exit 0; reviewer did not trace the AC1 header/input/button fixture or the typecheck-without-React-settings check line by line; no report written (PASS); log .harness/evidence/M63zzs-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 with M63zzq. 5 criteria; signals none; one outcome. Starts after M63zzr is DONE.
- Typing, clicking and submitting are M63zzu (owner, 2026-11-08: "Add browser checks"); dev server and HTTP stay off the menu (FR166 (5)).
- BLOCKED 2026-11-08 before any task was routed (Human Escalation Contract):
  Problem: the milestone pins react and react-dom at 19.2.3 (the mobile app's react version) as server devDependencies, installed offline from the local bun cache. react-dom 19.2.3 is not in the local bun cache and not anywhere else on this Mac, so that pin cannot be installed without the network, and the run's rules forbid network installs.
  Requirement/milestone affected: M63zzs Outcome (fixture React copies, 'pin react and react-dom ... 19.2.3, installed from the local bun cache'); M63zzs-AC1 (render steps over a fixture React project); FR165 (2) ('React and React DOM taken from a pinned local copy, no network'), AC163 (a).
  Attempts made:
  1. ~/.bun/install/cache holds react@19.2.3 but react-dom only at 18.2.0, 18.3.1, 19.3.0 and 19.3.1 (`ls ~/.bun/install/cache | grep react-dom`; the react-dom manifest folder lists the same four).
  2. Searched the repository's node_modules: mobile/node_modules/react-dom is 19.3.0 (pulled in transitively; mobile/package.json pins react 19.2.3 and does not list react-dom). No react-dom@19.2.x under ~/Projects or ~/.npm.
  3. Checked whether a mixed pair would work: react-dom 19.3.0 declares peer react ^19.3.0 and 19.3.1 declares ^19.3.1, and react-dom's server renderers (cjs/react-dom-server.bun.*.js, .node.*.js) carry the 'Incompatible React versions' runtime check, so react 19.2.3 with any cached react-dom 19.3.x fails at render time.
  4. The only matching pair in the cache besides 18.x is react 19.3.1 + react-dom 19.3.1 (both cached).
  Remaining issue: which React version the server's test copy is pinned to. The menu steps use each job project's own react and react-dom (FR165 (1)); the server pin only feeds this repo's fixture tests, so the version affects only how closely those tests match the mobile app.
  Recommended decision: pin react and react-dom at 19.3.1 (both in the local cache, installs offline) for the fixture tests, and amend the M63zzs Outcome's '19.2.3' accordingly. Alternative: allow one network install of react-dom 19.2.3. No code was changed; the next run starts M63zzs from Baseline unchanged.
- milestones.md was 3790 lines at phase open; M63zzq detail archived to .harness/archive/M63zzq.md (75 lines moved, 12 left; file now 3726 lines). Still over 400 because the remaining unsettled milestones (M63zzm DEFERRED onwards) cannot be archived.
- Owner's answer 2026-11-08, via question in chat (the pinned react-dom 19.2.3 is not in the local bun cache; use the cached 19.3.1 pair or download): "We should allow downloads of new software that is needed". So build sessions may install a needed package from the language's normal registry (npm for bun) when it is not in the local cache; M63zzs pins react and react-dom at the mobile app's version 19.2.3 and installs them from the npm registry (network allowed). Unblocked: status TODO, starts from Baseline.
- BLOCKED 2026-11-08 after T1-T3 were built and accepted (Human Escalation Contract): Problem: FR165 (1) appends the new page, JSON and function phrases to the TypeScript check menu (TYPESCRIPT_MENU, returned by menuFor and read by jobs.ts/featurePlan.ts). The existing test server/src/jobs/checkMenu.test.ts 'has the 14 first-menu entries in order, found by language' asserts `expect(menuFor("typescript")).toBe(TYPESCRIPT_MENU)` and `expect(TYPESCRIPT_MENU.map(...)).toEqual([<exactly the 14 first-menu phrases>])`, so any appended entry fails it. FR165 (4) and this run's rules make changing an existing expect a stop for the owner. Requirement/milestone affected: FR165 (1), (4); AC163 (f); M63zzs-AC4 (append-only), M63zzs-AC5 (no changed or removed expect line; focused tests pass). Attempts made: 1. Looked for a design that keeps the assertion as written: menuFor must return TYPESCRIPT_MENU by identity (toBe) and the pipeline reads menuFor (jobs.ts:728, featurePlan.ts:82), so a separate list would need jobs.ts/featurePlan.ts changes outside 'the menu file and its catalogue' (FR165 (4)) and the new steps would still not be on the menu the test pins; no honest alternative. 2. Built the whole milestone anyway (T1 c31d1b7e blanks, T2 18509f6d render/page steps + react/react-dom 19.2.3 pin, T3 JSON/function steps): new tests checkMenuBlanks 15/0, checkMenuPage + checkMenuBlanks + checkMenuProposal 44/0, checkMenuJsonFunction 6/0; checkMenu.test.ts 19 tests, 18 pass, 1 fail = only this test (its diff shows only the 15 appended phrases as extra); server typecheck exit 0. Remaining issue: the one existing test's expected list. Recommended decision: allow appending the 15 new phrases to the end of that test's expected list (added lines only; the 14 existing lines, their order and the toBe line unchanged, so the first menu stays pinned exactly). Alternative: keep the test untouched and add a separate first-14-prefix test, which still leaves this test failing, so it is not workable without editing it.
- Render/page/JSON/function failure tests run cucumber directly rather than runRedGate, because the gate's fixture typecheck needs @types/react in a React fixture. Page element matching is regex-based; for nested same-tag elements the text check reads up to the first closing tag.
- milestones.md is about 3750 lines; nothing archivable (only M63zzr is settled with detail, and it is the most recently settled).
- Owner OK 2026-11-08, via question in chat (the exact 14-entry menu test in server/src/jobs/checkMenu.test.ts 'has the 14 first-menu entries in order, found by language' fails once FR165's steps are appended; change it to say the first 14 entries are still there unchanged and in order, with more allowed after them, for M63zzs and M63zzu): "Yes, for both (Recommended)". So M63zzs may change that one test's assertions as described (prefix check of the 14 first-menu phrases, in order, unchanged; menuFor still returns TYPESCRIPT_MENU) and no other expect line. Unblocked: status IN_PROGRESS; T1-T3 stay accepted; finish the phase from there.


