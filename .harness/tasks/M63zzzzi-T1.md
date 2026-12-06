TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one new pure check added to redContentCheck with stated inputs, a stated reason text and two committed fixtures as oracle".

Goal:
FR205 (2): in `redContentCheck` (/Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/redContent.ts, ~line 29-77) turn down a JavaScript/TypeScript red test that reads `.props` from an UNRENDERED element of a capitalised component name the test imports. Forms to catch (name is a capitalised identifier imported by the test, e.g. `import App from "./App"` or `import { App } from ...`):
  (a) inline: `(<App />).props` (also with props/children, e.g. `(<App title="x" />).props`)
  (b) bound name: `const app = <App />` (also let/var, optional parentheses) and later `app.props` (including `app.props?.children`, `app?.props`), when that name is never assigned again (no later `app =` assignment);
  (c) `React.createElement(App ...)` or `createElement(App ...)`, inline `.props` or bound to a name then `.props`.
Left alone (no turn-down from this check): a component passed to render (e.g. `render(<App />)` and then screen queries), lower-case (HTML) elements like `<div />.props`, `.props` reads on anything else, and a bound name that is assigned again later.
Reason text (exact, with the component name substituted for App):
"the test reads .props from <App />, which is never rendered: an element only holds the props you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on the page."
Prefix it the way the other redContent reasons are presented if they carry a common prefix (look at fixedValuesReason / noChecksReason in server/src/jobs/redTestShape.ts and follow the same pattern; the sentence above must appear verbatim in the reason). Put the detection in a small exported pure function (in redTestShape.ts or a new file server/src/jobs/redUnrenderedProps.ts) and call it from redContentCheck after the existing hasNoChecks check and before the out-of-task checks, only for JS/TS test files (see how the file decides language elsewhere; Python tests are never affected). Use `codeOnly` (redTestShape.ts:383) or similar to ignore comments/strings if that is what neighbouring checks do.

Acceptance Criteria (M63zzzzi-AC2 in .harness/milestones.md section "## M63zzzzi"; FR205 (2), (5) in .harness/requirements.md lines 3901-3943):
- New test file server/src/jobs/redUnrenderedProps.test.ts, written first and seen failing (red), then passing: inline form, bound-name form, React.createElement and createElement forms turned down with the reason; rendered component, lower-case element, reassigned name and a non-imported/other `.props` read left alone (reason null from this check, i.e. redContentCheck returns reason null for an otherwise valid test).
- New replay test server/src/jobs/redUnrenderedPropsReplay.test.ts (pattern: server/src/jobs/redClimbingAliasReplay.test.ts) for the committed fixtures server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t1-a2.json (redContentCheck reason contains the unrendered-props sentence for <App />) and ...__49a94db8__t1-a1.json (its verdict from redContentCheck is the same as before your change — compute it before changing code and assert it). Task files for both: ["src/App.tsx", "package.json"], test file "src/App.test.tsx"; read the fixture's fields first (it may carry its own task files/test file — use those if present).
- The existing red replay (src/jobs/redReplay.test.ts) still gets none wrong outside known-wrong.json; if it fails, STOP and report the fixture ids — do not edit labels.json, known-wrong.json or any fixture.

Relevant Files:
- server/src/jobs/redContent.ts (change)
- server/src/jobs/redTestShape.ts (change, or read only if you use a new file)
- server/src/jobs/redContent.test.ts, redContentBareName.test.ts, redClimbingAliasReplay.test.ts (patterns)
- Diagnosis: .harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md (part 2)

Files Allowed To Change:
- server/src/jobs/redContent.ts
- server/src/jobs/redTestShape.ts
- server/src/jobs/redUnrenderedProps.ts (new, optional)
- server/src/jobs/redUnrenderedProps.test.ts (new)
- server/src/jobs/redUnrenderedPropsReplay.test.ts (new)

Constraints:
- Do not edit any existing test file, fixture, prompt or schema file. Existing tests' assertions must stay unchanged; if an existing test fails, STOP and report the test and expect line.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean, push). Never discard uncommitted work; others' uncommitted files are not yours.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none). Never copy tokens anywhere.
- Run each test command once in the foreground with a timeout (600000 ms); never background; no sleep/poll loops; no full test suite.
- Another worker is editing server/src/jobs/jobs.ts and server/src/jobs/taskRedGreen.ts and adding src/http/jobsRedAlreadyDone.test.ts at the same time; typecheck errors located only in those files are not yours — report them, do not fix them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redUnrenderedProps.test.ts src/jobs/redUnrenderedPropsReplay.test.ts src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/taskRedGreenKeepsWorking.test.ts && bun test src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Made-up model answer edits (list, or "none")
- Unresolved issues
