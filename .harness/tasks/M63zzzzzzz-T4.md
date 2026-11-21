TASK  M63zzzzzzz-T4  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — one new replay test file whose assertion the packet states, following the test added in T1)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzz-rules.txt first; every line applies.

Goal:
A new test replays run 2026-11-20T23-55-15-068Z-2ievnf job 2 (8c8306ea)'s locked scenario under the fixed step file and shows its scenario check passes for a correct React list app.

Relevant Requirements:
FR262 (5) last sentence in .harness/requirements.md (lines 5777-5816); AC261 (line 7849); milestone criterion M63zzzzzzz-AC4's last clause ("a replay of this run's job 2 (fixtures 2026-11-20T23-55-15-068Z-2ievnf__8c8306ea) under the fixed step file passes its scenario check").

Decision from T1 (committed dd78679d): server/src/jobs/checkMenuReactPage.test.ts builds a project with createProject + menuStepFileContent("typescript") + symlinked happy-dom/react/react-dom and runs a feature through the check menu. Reuse that approach (copy helpers into the new file; do not edit or export from checkMenuReactPage.test.ts).

Acceptance Criteria:
- NEW test file server/src/jobs/checkMenuReactPageReplay2ievnf.test.ts that:
  1. reads the committed fixture server/fixtures/plan-replies/replies/2026-11-20T23-55-15-068Z-2ievnf__8c8306ea__plan-1.json at test time (path relative to import.meta.dir) and takes `context.approved_scenarios[0]` ("Verify adding an item to the list": Given the project folder has a package.json; When I open the page "src/index.html"; I type "Buy milk" into "input"; I click the button with the text "Add"; Then the page contains the text "Buy milk"; the page has an element "button" with the text "Delete");
  2. turns it into the feature file text the server itself would write for a locked scenario — find the server's own function that renders approved scenarios (phrase with {string} args) into a .feature file (grep server/src/jobs for where `features/job-` files or `approved_scenarios` are written) and call it; if none is exported, fill each phrase's {string} placeholders with the quoted args in order, Given/When/Then with And for repeats, and say so in your return;
  3. in a project with package.json, React (symlinked as in T1), src/index.html (`<div id="root"></div>` + module script `./main.tsx`), src/main.tsx rendering src/App.tsx, and src/App.tsx a controlled input + "Add" button + `<ul>` of items each with a "Delete" button (the job's task files were src/App.tsx, src/index.html, package.json per server/fixtures/red-tests/tests/2026-11-20T23-55-15-068Z-2ievnf__8c8306ea__t0-a4.json), runs that feature through the check menu and asserts the scenario passes (all steps passed, no failure).
- Do not change any fixture.

Relevant Files:
- server/src/jobs/checkMenuReactPage.test.ts (read only; pattern)
- server/fixtures/plan-replies/replies/2026-11-20T23-55-15-068Z-2ievnf__8c8306ea__plan-1.json (read only)
- server/src/jobs/*.ts (read only; find the feature-file renderer)

Files Allowed To Change:
- server/src/jobs/checkMenuReactPageReplay2ievnf.test.ts (new)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken tests. No production code change (if one seems needed, STOP and return BLOCKED explaining why).

Tests:
cd server && bun test ./src/jobs/checkMenuReactPageReplay2ievnf.test.ts ./src/jobs/checkMenuReactPage.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts)
- Test result
- Unresolved issues
