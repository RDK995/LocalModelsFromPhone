## M63zzzr — A TypeScript job whose unit test uses Testing Library's jest-dom checks passes the typecheck, because the server adds the missing type info for bun:test

Status: DONE

### Outcome

FR188 (AC187). Fix loop round 3's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T01-21-09-928Z-6n0h3r, diagnosis `.harness/evidence/e2e/2026-11-10T01-21-09-928Z-6n0h3r/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 920d06e4 task 1 (build src/App.tsx) had a locked red test src/App.test.tsx doing `import '@testing-library/jest-dom';` and `expect(...).toBeInTheDocument()`; in green the test passed (2 pass, 0 fail) and lint passed, but `bun run typecheck` failed three times with TS2339 "Property 'toBeInTheDocument' does not exist on type 'Matchers<HTMLElement>'": jest-dom's shipped types extend Jest/Vitest matchers, not bun:test's Matchers<T>; the worker could not edit the locked test, asked for @types/jest-dom (does not exist, 404) and reinstalled jest-dom, then asked a task_question the unattended runner does not answer. FR184's set-up (server/src/jobs/domTestPreload.ts, jobs.ts domPreloadForTest / setUpDomTestPreload ~line 3832-3893) covers the run-time page only. Fix (FR188 (1)-(4)): (1) in domTestPreload.ts a helper (e.g. setJestDomTypes(worktree)) writes, when missing, a declaration file the tsconfig includes (e.g. src/jest-dom.d.ts: `import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers"; declare module "bun:test" { interface Matchers<T = unknown> extends TestingLibraryMatchers<unknown, T> {} }`), adding the path to tsconfig include when not covered (keeping other settings) or reporting not set with a reason; returns set / unchanged / not set like DomTestPreloadResult; idempotent; (2) a pure needsJestDomTypes(source) using the same tokenizer as needsDomTestPreload: true for import/bare import/dynamic import/require of @testing-library/jest-dom or @testing-library/jest-dom/<sub>, false in comments or plain strings; (3) in jobs.ts, wherever FR184 (3) runs for a task's test file (before checkRed/checkRedStage and before checkTask), a test meeting (2) also gets (1) after the preload; the declaration file (and tsconfig.json when changed) join the committable files and the red stage's server files; dom_test_preload_set names it; one plain feedback sentence; not set records dom_test_preload_not_set and the checks run as today; nothing in place to change means no event; (4) tests: a fixture whose test imports jest-dom and calls toBeInTheDocument() has no TS2339 under tsc --noEmit after (1) (offline fallback: file content and tsconfig coverage checked, skip reason stated), second call unchanged, a test without the import gets no file; through the job API a red/green job whose red test imports jest-dom gets the file, the event, and a task commit including it. Unchanged (FR188 (5)): prompts, red gate checks (FR181-FR183, FR185), FR184's preload and bunfig.toml handling, the check menu, the Python path, jobs whose test does not meet (2); the diagnosis's optional run-time matcher registration in the preload is not taken. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzp detail to .harness/archive/ (Cheap); T1 needsJestDomTypes and setJestDomTypes in domTestPreload.ts with unit tests (e.g. new src/jobs/jestDomTypes.test.ts, incl. the tsc fixture) (Cheap); T2 jobs.ts wiring beside setUpDomTestPreload with job-API tests (e.g. new src/http/jobsJestDomTypes.test.ts) (Mid). Signals: none (production files server/src/jobs/domTestPreload.ts, server/src/jobs/jobs.ts; one outcome: a job whose test uses jest-dom matchers passes bun run typecheck). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts src/jobs/taskRedGreen.test.ts` plus the new unit test file; group 2 `bun test src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts` plus the new job-API test file; group 3 `bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts`; group 4 `bun test src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR188. Traces to: FR188, AC187, FR184, FR185, FR162, FR137, FR150, FR70. Depends on: M63zzzq.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzr.md` — RECORDED; 2 claim mismatches: C9 observed but not claimed (uncommitted server/scripts/e2e-runner-package.test.ts, not this milestone's); C16 has no entry under ## Components (only deviation D-M36-1).

### Acceptance Criteria

- [x] **M63zzzr-AC1**: The jest-dom type helper writes the bun:test matcher declaration file into a folder the project's tsconfig includes (adding the path to include when needed, keeping other settings), changes nothing on a second run, reports not set with a plain reason for a tsconfig it cannot read; the needs-types helper is true for bare import, import-from (including @testing-library/jest-dom/matchers), dynamic import and require of jest-dom, false for the same words in a comment or plain string, and inputs are not mutated (AC187 (a), (b), FR188 (1), (2)).
- [x] **M63zzzr-AC2**: In a fixture Bun TypeScript project whose test imports @testing-library/jest-dom and calls toBeInTheDocument() (as run 6n0h3r's src/App.test.tsx), after the helper `tsc --noEmit` reports no TS2339 for the matcher (or, when the packages cannot be resolved offline, the stated fallback checks the file content and tsconfig coverage with the skip reason recorded); a test without the import gets no file (AC187 (c), FR188 (4)).
- [x] **M63zzzr-AC3**: Through the job API, a red/green job whose red test imports @testing-library/jest-dom gets the declaration file, records dom_test_preload_set naming it, the worker feedback says the types are set up, and its task commit includes the file; a job whose test does not import jest-dom gets no file; a not-set result records dom_test_preload_not_set and the checks still run (AC187 (d), FR188 (3)).
- [x] **M63zzzr-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the red gate checks, FR184's preload handling and the Python path unchanged; the plan replay keeps every accepted id and the red replay its score; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC187 (e), FR188 (5)).

### Baseline

aa65a91314187824f561678b51795e06739a6e4a on m63zzzr-jest-dom-types

### Evidence

- T0 archive M63zzzp detail (Cheap, attempt 1, PASS) — commit 8d475a86; .harness/archive/M63zzzp.md.
- T1 needsJestDomTypes and setJestDomTypes in server/src/jobs/domTestPreload.ts, plus @testing-library/jest-dom dev dependency for the tsc fixture (Cheap, attempt 1, PASS) — commit a5237ee0; tests server/src/jobs/jestDomTypes.test.ts; .harness/evidence/M63zzzr-T1-verifier.log (exit 0, 79 pass/0 fail across 4 files, typecheck 0). AC1, AC2.
- T2 jobs.ts domPreloadForTest wiring (Mid, attempt 3, PASS; routed Mid: ORDINARY_IMPLEMENTATION) — left uncommitted by the previous session, re-verified 2026-11-10 by a fresh verifier: packet Tests in 4 foreground groups all exit 0, 16+8+25+26 = 75 pass/0 fail (10 files incl. planReplay), typecheck 0, files within allowed list, Tests Weakened NO; returned files reach checkRed serverFiles (jobs.ts:3503-3505) and guardAndCommit (jobs.ts:3522-3526, 3999), guard allow-list unchanged — commit 5351263c; tests server/src/http/jobsJestDomTypes.test.ts:174-207 (cases a, b, c); .harness/evidence/M63zzzr-T2-verifier.log. AC3.
- AC4: verifier `git diff aa65a913 -- 'server/**/*.test.ts'` shows only new files (src/jobs/jestDomTypes.test.ts, src/http/jobsJestDomTypes.test.ts); no existing expect line changed or removed; no made-up model answer edited. Milestone-level run is the reviewer's.
- Task records reconciled into state.json 2026-11-10 (tasks[] was empty after the previous session stopped).

### Validation

Reviewer runs once, from server/, each in the foreground:
1. `bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts src/jobs/taskRedGreen.test.ts src/jobs/jestDomTypes.test.ts`
2. `bun test src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts src/http/jobsJestDomTypes.test.ts`
3. `bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts`
4. `bun test src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
5. `bun run typecheck`

### Review

- Cycle 1: PASS — harness:reviewer, tier Mid, model sonnet (ORDINARY_IMPLEMENTATION), range aa65a913..772a9abb, 2026-11-10. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation: group 1 102/0, group 2 19/0, group 3 25/0, group 4 42/0 (planReplay, redReplay included), typecheck clean. Log `.harness/evidence/M63zzzr-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 3 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T01-21-09-928Z-6n0h3r, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): the trigger is the test's own import of jest-dom, not package.json listing it alone; the declaration file goes under src/, which the kit tsconfig includes; the diagnosis's optional run-time matcher registration in the preload file is not taken.
- Seen in the run, not the cause: the worker asked for a package name that does not exist (@types/jest-dom) and the owner's registry allowed it (404); the task split was skipped and the job asked a task_question; left for their own plans.
- T2 design note: domPreloadForTest now also runs setJestDomTypes for a test that imports jest-dom without a page library (no DOM preload then); a test without a jest-dom import is unchanged.

