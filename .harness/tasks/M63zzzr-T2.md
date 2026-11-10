TASK M63zzzr-T2 — the server sets up the jest-dom matcher types for a task whose test imports jest-dom (FR188 (3), (4) job-API part)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring in the 5200-line jobs.ts task loop beside setUpDomTestPreload, with a job-API test driving a red/green job through fake model replies".

Goal:
T1 (already committed) added to server/src/jobs/domTestPreload.ts: JEST_DOM_TYPES_FILE ("src/jest-dom.d.ts"), JEST_DOM_TYPES_SOURCE, setJestDomTypes(worktree): DomTestPreloadResult (set {set: files written, may include "tsconfig.json"} / unchanged / not_set {reason}), and needsJestDomTypes(source). Read them first.
Wire them into server/src/jobs/jobs.ts in `domPreloadForTest` (~line 3832), which is the single place FR184 (3) runs for a task's test file (called before checkRed in the red stage ~line 3503 and before checkTask in green ~line 3522):
- After the existing `setUpDomTestPreload(...)` call (whatever it returned, including a failed install), if needsJestDomTypes(source) is true, call setJestDomTypes(worktree):
  - set: push JEST_DOM_TYPES_FILE and, when set.set includes "tsconfig.json", "tsconfig.json" onto the returned files; record ONE event { kind: "dom_test_preload_set", detail: `task ${n}: ${testFile} imports @testing-library/jest-dom; set ${set.set.join(", ")}` } (so the detail names src/jest-dom.d.ts); this.save(job); append to the returned feedback (newline-joined with the preload feedback if any) exactly one plain sentence: "The server set up the jest-dom matcher types for bun:test (src/jest-dom.d.ts), so expect(...).toBeInTheDocument() and the other jest-dom checks typecheck."
  - unchanged: push JEST_DOM_TYPES_FILE onto files (so the guard and the red stage still treat it as the server's), no event, no feedback.
  - not_set: record { kind: "dom_test_preload_not_set", detail: `task ${n}: jest-dom types: ${reason}` }, save, return files/feedback as the preload part produced; the checks run as today.
- A test that does not meet needsJestDomTypes: behaviour byte-for-byte as today. Python projects: unchanged (domPreloadForTest already returns early).
- The returned files already flow into manifestFiles, the red stage's serverFiles (checkRed gets [...new Set(manifestFiles)]) and guardAndCommit; confirm by reading that src/jest-dom.d.ts and tsconfig.json then reach the task commit. If the guard has a separate allow-list that would refuse them, extend it minimally and say so.
- Do not change setUpDomTestPreload, the allowed-install branch (~line 3468), prompts, red gate checks, or the check menu.

Job-API test: new file server/src/http/jobsJestDomTypes.test.ts, modelled closely on server/src/http/jobsDomTestPreload.test.ts (fake Ollama replies queue, fake installRunner that writes happy-dom into package.json like addsHappyDom, createProject for a TypeScript project, taskCommitFiles helper). describe titles / it titles start with "M63zzzr-AC3". Cases:
  (a) a red/green job whose red test (e.g. src/App.test.tsx) does `import '@testing-library/jest-dom';` and `import { render } from "@testing-library/react";` and calls toBeInTheDocument: after the job runs, the worktree/repo has src/jest-dom.d.ts with JEST_DOM_TYPES_SOURCE, job events include a dom_test_preload_set whose detail contains "src/jest-dom.d.ts", the worker feedback sent to the model (captured from the fake chat's messages) contains "jest-dom matcher types for bun:test", and the task commit's file list includes src/jest-dom.d.ts. Stub packages in node_modules as the model file does if checks need them; the checks (typecheck/test commands) may be faked or configured exactly as the model file does — follow it.
  (b) a job whose red test imports only @testing-library/react (no jest-dom): no src/jest-dom.d.ts, and no event detail mentions jest-dom.
  (c) a project whose tsconfig.json is not plain JSON (has a // comment) with a jest-dom test: a dom_test_preload_not_set event whose detail mentions jest-dom types and plain JSON is recorded, no src/jest-dom.d.ts is written, and the job still reaches its normal outcome (the checks ran: a red check is recorded).
Made-up model answers in existing tests may be edited with assertions unchanged (owner's standing class-level OK); list every such edit (file:line) in Unresolved/Summary. Prefer not to edit existing tests at all.

Relevant Requirements:
FR188 (3), (4), (5) and AC187 (d), (e) in .harness/requirements.md (FR188 ~line 3212, AC187 ~line 4780).

Acceptance Criteria:
- M63zzzr-AC3 in .harness/milestones.md (M63zzzr section): cases (a), (b), (c) above pass.
- Existing tests in the Tests line pass unchanged (no expect line changed or removed).
- bun run typecheck passes.

Relevant Files:
- server/src/jobs/jobs.ts (domPreloadForTest ~3832-3842, setUpDomTestPreload ~3849-3893, red/green call sites ~3500-3530; imports at top)
- server/src/jobs/domTestPreload.ts (T1's helpers)
- server/src/http/jobsDomTestPreload.test.ts (model test)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsJestDomTypes.test.ts (new)
- (only if a made-up model answer must change, assertions unchanged) the existing test files in the Tests line

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzr-jest-dom-types); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json or .harness/milestones.md.
- Downloads of a needed package from the normal npm registry are allowed.
- Do not change server/src/jobs/domTestPreload.ts (T1 owns it, already accepted) unless a real bug blocks you; then stop and report it.

Tests:
cd server && bun test src/http/jobsJestDomTypes.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts src/jobs/planReplay.test.ts && bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command, typecheck exit)
- Unresolved issues
