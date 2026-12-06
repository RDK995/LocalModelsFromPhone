TASK M63zzzr-T1 — jest-dom matcher types helper and its detection (FR188 (1), (2), (4) unit part)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two small isolated functions with stated inputs/outputs beside an existing model (setDomTestPreload, needsDomTestPreload), checked by a new unit test file".

Goal:
In server/src/jobs/domTestPreload.ts add, beside setDomTestPreload / needsDomTestPreload:
(1) exported constants JEST_DOM_TYPES_FILE = "src/jest-dom.d.ts" and JEST_DOM_TYPES_SOURCE, whose text is exactly:
    import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";
    
    declare module "bun:test" {
      interface Matchers<T = unknown> extends TestingLibraryMatchers<unknown, T> {}
    }
  (lines separated by "\n", ending with "\n"). If tsc shows that exact shape does not remove the TS2339 under bun-types (e.g. needs `// eslint-disable` or a different generic order), adjust minimally and say why in the Summary.
(2) export function setJestDomTypes(worktree: string): DomTestPreloadResult — reuse the existing DomTestPreloadResult type.
  - Reads <worktree>/tsconfig.json. Missing -> { kind: "not_set", reason: "tsconfig.json is missing" }. Not plain JSON (JSON.parse throws) -> not_set "tsconfig.json does not parse as plain JSON". Not a JSON object -> not_set with a plain reason. `include` present but not an array of strings -> not_set with a plain reason. When it is not_set, nothing at all is written.
  - Coverage: the file "src/jest-dom.d.ts" is covered when `include` is absent (TypeScript's default covers everything), or when some include entry covers it: entries equal to "src", "src/", "./src", "src/**/*", "./src/**/*", "src/**/*.ts", "src/**/*.d.ts", "**/*", "**/*.ts", "src/*", "src/*.ts", "src/jest-dom.d.ts", "./src/jest-dom.d.ts" (a small explicit set, or an equivalent simple glob check; keep it simple and tested). Also treat it as not covered when `exclude` or `files`-only setups would hide it only if trivially detectable; otherwise ignore exclude (document in a one-line comment).
  - Not covered -> append "src/jest-dom.d.ts" to `include` and rewrite tsconfig.json with JSON.stringify(parsed, null, 2) + "\n", keeping every other key and value; "tsconfig.json" is then in the `set` list.
  - Writes JEST_DOM_TYPES_FILE (mkdir src/ if needed) when the file is missing. If the file exists with exactly JEST_DOM_TYPES_SOURCE, it is left alone. If it exists with different content, leave it alone too (do not overwrite the project's own file) and do not count it as set.
  - Returns { kind: "set", set: [files written, e.g. "src/jest-dom.d.ts", "tsconfig.json"] } or { kind: "unchanged" }. A second call after a set returns unchanged and changes no byte.
(3) export function needsJestDomTypes(source: string): boolean — pure, using the SAME tokenizer (tokenize) and the same import/require/dynamic-import/import-from/export-from matching as needsDomTestPreload; refactor the matching loop into a shared private function taking a specifier predicate so both use it (needsDomTestPreload's behaviour must not change). The predicate: value === "@testing-library/jest-dom" || value.startsWith("@testing-library/jest-dom/"). False for the same words in a comment or in a plain string that is not an import specifier (e.g. const s = "@testing-library/jest-dom"), and false for `@testing-library/jest-domx` or `@testing-library/react`.
Update the file's header comment with one or two lines naming FR188.

Unit tests (new file server/src/jobs/jestDomTypes.test.ts, describe titles starting "M63zzzr-AC1" / "M63zzzr-AC2", model it on server/src/jobs/domTestPreload.test.ts's worktreeWith helper):
- AC1: kit-like tsconfig with include ["src"] (and another with "src/**/*") -> set ["src/jest-dom.d.ts"], file content equals JEST_DOM_TYPES_SOURCE, tsconfig byte-unchanged; second call unchanged with identical bytes. tsconfig with include ["app"] plus compilerOptions {strict:true, jsx:"react-jsx"} -> set includes "tsconfig.json", parsed include is ["app","src/jest-dom.d.ts"], compilerOptions deep-equal the original; second call unchanged. tsconfig with no include -> file written, tsconfig unchanged. tsconfig with a comment (`// x` line, not plain JSON) -> not_set with a reason mentioning plain JSON and no src/jest-dom.d.ts written. Missing tsconfig -> not_set. Existing src/jest-dom.d.ts with the same content -> unchanged.
- AC1 needsJestDomTypes: true for `import '@testing-library/jest-dom';`, `import "@testing-library/jest-dom/vitest";`, `import { toBeInTheDocument } from "@testing-library/jest-dom/matchers";`, `await import("@testing-library/jest-dom")`, `require("@testing-library/jest-dom")`; false for `// import '@testing-library/jest-dom';`, `/* import "@testing-library/jest-dom" */`, `const s = "@testing-library/jest-dom";`, `import { render } from "@testing-library/react";`, empty string. The input string is unchanged after the call (trivially, strings are immutable; assert source === copy). Also one test that needsDomTestPreload still returns true for `import { render } from "@testing-library/react"` and false for a comment (proves the refactor kept it).
- AC2 fixture (measured on run 6n0h3r's shape): a temp dir with package.json {"type":"module"}, tsconfig.json {"compilerOptions":{"strict":true,"noEmit":true,"target":"ES2022","module":"ESNext","moduleResolution":"bundler","jsx":"react-jsx","types":["bun-types"],"skipLibCheck":true},"include":["src"]}, and src/App.test.tsx:
    import { describe, it, expect } from "bun:test";
    import '@testing-library/jest-dom';
    describe("App", () => { it("shows", () => { const el = document.createElement("div"); document.body.appendChild(el); expect(el).toBeInTheDocument(); }); });
  (add `/// <reference lib="dom" />` or "lib":["ES2022","DOM"] in the fixture's compilerOptions so document typechecks). Make node_modules resolve: symlink <fixture>/node_modules -> <server>/node_modules (server dir found from import.meta.dir). Run tsc from the server's node_modules (`<server>/node_modules/typescript/bin/tsc --noEmit -p <fixture>`), via Bun.spawnSync, once BEFORE setJestDomTypes (expect output to contain "TS2339" and "toBeInTheDocument" — this proves the fixture reproduces the failure) and once AFTER (expect no "TS2339" in the output, and exit 0). @testing-library/jest-dom is NOT currently in server/node_modules: add it as a pinned dev dependency with `cd server && bun add -d -E @testing-library/jest-dom` (downloads allowed). If the install cannot complete offline, keep the test but make the tsc parts skip with a stated reason (test.skipIf on resolvability of @testing-library/jest-dom/matchers from the server dir, reason in the test title), and add a fallback test checking the written file's content equals JEST_DOM_TYPES_SOURCE and the tsconfig include covers src/.
- AC2: a fixture whose test source has no jest-dom import: needsJestDomTypes(source) is false, so (as the caller will do) nothing is written — assert needsJestDomTypes false and that src/jest-dom.d.ts does not exist in that worktree (do not call setJestDomTypes for it).

Relevant Requirements:
FR188 (1), (2), (4) and AC187 (a), (b), (c) in .harness/requirements.md (FR188 at ~line 3212, AC187 at ~line 4780).

Acceptance Criteria:
- M63zzzr-AC1 and M63zzzr-AC2 as written in .harness/milestones.md (M63zzzr section, ~line 3461 before archiving shifts it): the bullets above all have a passing test.
- Existing tests in src/jobs/domTestPreload.test.ts still pass unchanged.
- bun run typecheck passes (src/**/* includes the new test file; the AC2 fixture lives in a tmp dir, not under src/).

Relevant Files:
- server/src/jobs/domTestPreload.ts (173 lines; tokenizer and needsDomTestPreload at lines 103-173)
- server/src/jobs/domTestPreload.test.ts (model for the test helpers)
- server/src/jobs/reactTsconfig.ts (model for tsconfig.json reading and its not_set reasons)
- server/tsconfig.json, server/package.json

Files Allowed To Change:
- server/src/jobs/domTestPreload.ts
- server/src/jobs/jestDomTypes.test.ts (new)
- server/package.json and server/bun.lock (only the added pinned @testing-library/jest-dom devDependency)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzr-jest-dom-types); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json or .harness/milestones.md.
- Downloads of a needed package from the normal npm registry are allowed.
- Do not change server/src/jobs/jobs.ts (another task wires it in).
- Do not register jest-dom matchers at run time in the preload file (FR188 (5)); DOM_TEST_PRELOAD_SOURCE and setDomTestPreload's behaviour stay unchanged.

Tests:
cd server && bun test src/jobs/jestDomTypes.test.ts src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail/skip counts, typecheck exit; say whether the AC2 tsc test ran or skipped, and the before/after tsc output lines)
- Unresolved issues
