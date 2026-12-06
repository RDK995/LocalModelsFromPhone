TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new tokenizer-based detector and a second bunfig preload setter in domTestPreload.ts reusing planBunfig's shapes, plus unit tests and one real bun test run in a temp project; clear test oracle".

Goal:
Add to server/src/jobs/domTestPreload.ts (FR203 (1)): (A) a matcher detector, (B) a setter that registers jest-dom's matchers at run time under bun test. No wiring into jobs.ts in this task (that is the next task).

Relevant Requirements:
- FR203 (1), (4), (5): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3822-3865. AC202 (a)-(c): lines 5518-5526.
- Milestone M63zzzzg (.harness/milestones.md, section "## M63zzzzg"), criteria M63zzzzg-AC2 and M63zzzzg-AC3.

What to build:
(A) `export function usesJestDomMatchers(source: string): boolean` (name as given). True when needsJestDomTypes(source) is true (a jest-dom import), OR when the source has a member call of a jest-dom matcher name: the token sequence punct "." , word <matcher>, punct "(" using the existing `tokenize` in the same file (so comments and plain/template strings never count). Matcher names (export the list as `JEST_DOM_MATCHERS`): toBeInTheDocument, toHaveValue, toHaveTextContent, toBeVisible, toBeDisabled, toBeEnabled, toHaveAttribute, toHaveClass, toBeChecked, toHaveFocus, toBeEmptyDOMElement, toContainElement, toHaveStyle, toHaveDisplayValue, toBeRequired, toBeInvalid, toBeValid, toHaveFormValues, toContainHTML, toHaveAccessibleName, toHaveAccessibleDescription, toBePartiallyChecked, toHaveErrorMessage, toHaveRole, toHaveSelection. Check how tokenize emits "." (punct) and words; `.not.toBeInTheDocument(` must count too. needsJestDomTypes and needsDomTestPreload must stay exactly as they are.
(B) `export const JEST_DOM_PRELOAD_FILE = "test/jest-dom.ts"`, `export const JEST_DOM_PRELOAD_SOURCE` = exactly
    import { expect } from "bun:test";
    import * as matchers from "@testing-library/jest-dom/matchers";
    expect.extend(matchers);
  (one statement per line, trailing newline), and `export function setJestDomPreload(worktree: string): DomTestPreloadResult`:
  - writes test/jest-dom.ts when it is missing (an existing file is left alone);
  - bunfig.toml: lists "./test/jest-dom.ts" in the [test] preload. When the preload list already has "./test/happydom.ts" (or "test/happydom.ts"), insert the new entry right after it; otherwise append at the end of the list. Missing bunfig.toml / no [test] table / no preload line: create them as planBunfig does (with only the jest-dom entry). An entry "./test/jest-dom.ts" or "test/jest-dom.ts" already there: bunfig unchanged. Refuse (kind "not_set", nothing written at all) exactly the shapes planBunfig refuses (dotted test keys at top level, more than one [test] table, a preload that is not a plain one-line list, unreadable file), with the same reason texts.
  - Implement by generalising planBunfig internally (e.g. a private helper taking the entry to add and where to place it) so setDomTestPreload's behaviour and every result it returns stay byte-identical — its existing tests (domTestPreload.test.ts) must pass unmodified.
  - Result: { kind: "set", set: [...files written, in order bunfig.toml then test/jest-dom.ts] } | { kind: "unchanged" } | { kind: "not_set", reason }.
  - Update the file's top doc comment with one FR203 line.

New test file server/src/jobs/jestDomMatchers.test.ts (bun:test; temp dirs via mkdtemp under os.tmpdir()). Red first: run it before implementing and record that it fails.
  1. usesJestDomMatchers: true for `import "@testing-library/jest-dom";` with no matcher; true for `expect(screen.getByText("x")).toBeInTheDocument();` with no import; true for `.not.toBeVisible()`; true for the 66jqk4 t0-a4 red test (load its test source from server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a4.json — read the JSON to find the field holding the test source); false when matcher names appear only in // and /* */ comments, '...' / "..." / `...` strings; false for a plain bun test with toBe/toEqual only; false for `toBeInTheDocument` used as a bare identifier without a call or without a leading ".".
  2. setJestDomPreload on temp worktrees: (i) no bunfig → bunfig `[test]\npreload = ["./test/jest-dom.ts"]\n` and the preload file with exactly JEST_DOM_PRELOAD_SOURCE, result set [bunfig.toml, test/jest-dom.ts]; (ii) after setDomTestPreload → preload line becomes `preload = ["./test/happydom.ts", "./test/jest-dom.ts"]`; (iii) bunfig with `preload = ["./a.ts", "./test/happydom.ts", "./b.ts"]` → jest-dom inserted after happydom, before ./b.ts; (iv) running setJestDomPreload twice → second is { kind: "unchanged" } and bytes identical; (v) each refused shape (dotted test key, two [test] tables, multi-line preload) → not_set with planBunfig's reason, and no file written (preload file absent, bunfig bytes unchanged); (vi) setDomTestPreload results on the same inputs as its existing tests are unchanged (a short regression check or rely on domTestPreload.test.ts passing unmodified — say which).
  3. Real run (AC3's last clause): in a temp project dir, symlink the server's node_modules (as server/src/jobs/jestDomTypes.test.ts ~line 190 does), write a minimal package.json, tsconfig if needed, src/App.tsx (a minimal React component rendering e.g. a heading and an input with a value), and src/App.test.tsx that renders it with @testing-library/react and uses `expect(...).toBeInTheDocument()` and `toHaveValue(...)` with NO jest-dom import. Call setDomTestPreload then setJestDomPreload (and setJestDomTypes) on the dir, then spawn real `bun test src/App.test.tsx` (process.execPath, cwd the temp dir, with a timeout) and assert exit 0 and the pass line. Use the t0-a4 fixture's test source if it runs offline against a minimal App you write; otherwise a reduced copy — say which. If the server's node_modules lacks a needed package (react, react-dom, @testing-library/react, @happy-dom/global-registrator, @testing-library/jest-dom 7.0.1 with ./matchers), report it rather than adding dependencies.

Relevant Files:
- server/src/jobs/domTestPreload.ts (the change)
- server/src/jobs/domTestPreload.test.ts, server/src/jobs/jestDomTypes.test.ts (read only; patterns)
- server/package.json (read only; @testing-library/jest-dom 7.0.1)

Files Allowed To Change:
- server/src/jobs/domTestPreload.ts
- server/src/jobs/jestDomMatchers.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests: no existing test file may change at all; if an existing test breaks, fix your code, and if you cannot, return FAIL with the output.
- No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean). Other people's uncommitted/untracked files (.harness/evidence/, reports/, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) are not yours; leave them alone. Do not touch .harness/ except writing your log to .harness/evidence/M63zzzzg-T2-worker.log.
- Never contact 127.0.0.1:7789, never use launchctl, never start/restart any server, never copy tokens anywhere. Run every command once in the foreground with a timeout; no sleep/poll loops; never background a test. No full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/jestDomMatchers.test.ts src/jobs/domTestPreload.test.ts src/jobs/jestDomTypes.test.ts src/jobs/redCrash.test.ts src/jobs/redContent.test.ts && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the red run's failing output, briefly)
- Test result (pass/fail counts per command)
- Unresolved issues
