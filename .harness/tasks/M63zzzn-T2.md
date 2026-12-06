TASK M63zzzn-T2 — server sets up the simulated page (happy-dom preload) for a TypeScript task whose test draws a screen (jobs.ts wiring, job-API test)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring the T1 helpers into workTask (before checkRed and checkTask, and after an allowed @testing-library install) with a job-API test; needs care with the red stage's changed-file check".

Goal:
Wire setDomTestPreload / needsDomTestPreload (server/src/jobs/domTestPreload.ts, committed in d714d0fa — read only) into the job runner server/src/jobs/jobs.ts so that, in a TypeScript project, a task whose test file imports react-dom or @testing-library/* gets happy-dom installed (pinned, through the install runner) and the bun test preload set up before its red and green checks, and the task's commit includes bunfig.toml, the preload file and the manifest files. Add a job-API test file server/src/http/jobsDomTestPreload.test.ts. Built red, green, refactor.

Relevant Requirements:
FR184 (3), (4), (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3053-3095; AC183 (d), (e) at lines 4584-4595. Milestone criteria M63zzzn-AC3, M63zzzn-AC4 in .harness/milestones.md section "## M63zzzn".

Specification:
1. New private helper in the job runner class (near installPackage / checkRed), e.g.
   private async setUpDomTestPreload(job, index, worktree, why: string): Promise<{ files: string[]; feedback: string }>
   - Only for TypeScript projects (this.resolveProject(job.project)?.language !== "python"); Python returns { files: [], feedback: "" } and does nothing.
   - Reads package.json (missing/unreadable → ""). When listsInteractionDeps(text) is false: run `(this.limits.installRunner ?? runInstall)(worktree, interactionDepsArgv(), this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS)` (catch a throw as exit 1 like installPackage does); record a job.checks entry { check: "package_install", command, exit_status, output } like installPackage. A non-zero exit or timeout → push event { kind: "dom_test_preload_not_set", detail: `task ${index+1}: could not add ${interactionDepsLabel()}: <first non-empty output line or "the install timed out"/"exit N">` }, save, return { files: [], feedback: "" } (checks then run as today; never stuck).
   - Then run setDomTestPreload(worktree). not_set → event dom_test_preload_not_set with `task ${index+1}: ${reason}`; the install's manifest files (if it installed) are still returned in files.
   - files returned = (if the install ran and succeeded) MANIFEST_FILES.npm, plus "bunfig.toml" and DOM_TEST_PRELOAD_FILE when the helper returned set or unchanged (they are server-owned and must be committable even when already in place but uncommitted).
   - When anything changed (install ran, or helper returned set): push event { kind: "dom_test_preload_set", detail: `task ${index+1}: <why>; set <comma list of what changed: e.g. "happy-dom@20.12.0 and @happy-dom/global-registrator@20.12.0, bunfig.toml, test/happydom.ts">` }, save, and return feedback = one plain line, e.g. `The server set up a simulated page for bun test (happy-dom, preloaded from ./test/happydom.ts in bunfig.toml), so tests that render can use document and window.` When nothing changed (deps listed, helper unchanged): no event, feedback "".
2. Triggers (3)(a), inside workTask (it owns manifestFiles), TypeScript only, when the task's test file (task.test_file) exists in the worktree and needsDomTestPreload(its content) is true:
   a. immediately before `const red = await this.checkRed(job, index, worktree);` — call the helper (why: `${testFile} imports a library that draws a screen`), push its files into manifestFiles (dedupe ok) and into a local list `serverFiles` for this attempt, and pass serverFiles to checkRed → checkRedStage (see 3). If red passes, append the helper's feedback line (if non-empty) to the "The red stage passed..." feedback. If red fails, checkRed's reset removes the uncommitted files as today; nothing more.
   b. immediately before `const check = await this.checkTask(job, index);` — same call; push files into manifestFiles; append the feedback line (if non-empty) to whatever feedback is then set (check failure output / guard output); on success nothing more is needed.
   Because a red turn-down or a retry resets the worktree, (a)/(b) run each time; with everything in place they change nothing and record no event.
3. The red stage's changed-file check (server/src/jobs/taskRedGreen.ts checkRedStage, `others = changed.filter((p) => p !== testFile)`) must not count the server's own set-up files: add an optional input `serverFiles?: readonly string[]` (doc comment citing FR184 (3)) and exclude those paths from `others`. Without serverFiles nothing changes. checkRed gets an optional `serverFiles` parameter passed through. No other change to checkRedStage: the FR181-FR183 checks, their messages and order stay exactly as they are.
4. Trigger (3)(b): in the add_package branch, beside the FR162 react-dom tsconfig step (~jobs.ts line 3454), when installed.ok && answered.registry === "npm" && /^@testing-library\/[^/]+$/.test(answered.package) && language === "typescript": call the helper (why: `allowed npm ${answered.package}`), push files into manifestFiles, append its feedback line to feedback. A lone `react-dom` install does NOT trigger it (the FR162 step stays exactly as it is).
5. Imports: needsDomTestPreload, setDomTestPreload, DOM_TEST_PRELOAD_FILE from ./domTestPreload; interactionDepsArgv, interactionDepsLabel, listsInteractionDeps are already imported from ./interactionDeps; MANIFEST_FILES from ./packageInstall (check whether already imported).
6. Unchanged: every prompt text, the check menu's own happy-dom step (jobs.ts ~2352-2380), the FR162 tsconfig step, the Python path, jobs whose test file does not meet needsDomTestPreload.
7. Job-API test server/src/http/jobsDomTestPreload.test.ts (new; model it on server/src/http/jobsReactTsconfig.test.ts and server/src/http/jobsInteractionDeps.test.ts — their fake model replies, fake installRunner and project set-up). Test names prefixed "M63zzzn-AC3:". Cases:
   a. a red/green job in a TypeScript project whose red worker writes a test file importing `@testing-library/react` (e.g. `import { render } from "@testing-library/react"; import App from "./App";` with a real expect on App) and whose green worker writes the task file: the fake install runner is called with exactly interactionDepsArgv() (and it may write happy-dom and @happy-dom/global-registrator into package.json devDependencies, as a real `bun add` would); the job records a dom_test_preload_set event naming the task, bunfig.toml and test/happydom.ts; the task's commit (git show --name-only of the task commit in the job worktree / branch, as the other job-API tests check commits) includes bunfig.toml and test/happydom.ts (and package.json when the fake runner changed it). Use whatever fake unit/lint/typecheck commands the sibling tests use so red fails and green passes deterministically.
   b. a job whose test does not import react-dom / @testing-library: no install runner call for happy-dom, no dom_test_preload_* event, no bunfig.toml in the worktree / commit.
   c. a lone allowed `react-dom` npm install (as in jobsReactTsconfig.test.ts) with a test that does not import them: no happy-dom install, no dom_test_preload_* event, bunfig.toml absent.
   d. the fake install runner returns exit 1 for the happy-dom install: a dom_test_preload_not_set event with the reason is recorded, the job is not stuck because of it, and the checks run as today (the job carries on to its normal outcome).
   e. an allowed npm `@testing-library/react` install (trigger (3)(b)) with the fake runner succeeding: dom_test_preload_set recorded and bunfig.toml + test/happydom.ts are in the task commit.
   f. set-up already in place (package.json lists both packages, bunfig.toml and test/happydom.ts committed in the project at start): no install call, no dom_test_preload_* event.
8. Run the focused groups below. Existing tests must keep every expect line. If an existing test fails only because its made-up model answer (a fake worker reply) now triggers the set-up (e.g. a made-up red test importing @testing-library/react in a test without a fake install runner), you may edit that made-up model answer with every expect line unchanged; list each edit (file:line, old, new). Any other needed change to an existing expect line: stop and report FAIL, do not change it. Also grep the existing job-API tests for made-up test files importing react-dom or @testing-library and report what you found (with or without edits) — an existing test with no fake installRunner would otherwise run a real `bun add`.

Relevant Files:
- server/src/jobs/jobs.ts (workTask ~3257-3560: manifestFiles ~3328, add_package branch ~3434-3470, red finish ~3497-3510, checkTask call ~3511; installPackage ~3795; checkRed ~3820; check menu happy-dom step ~2352-2380 for the install pattern)
- server/src/jobs/taskRedGreen.ts (checkRedStage input ~46-62, changed-file check ~65-70)
- server/src/jobs/domTestPreload.ts, server/src/jobs/interactionDeps.ts, server/src/jobs/packageInstall.ts (read only)
- server/src/http/jobsReactTsconfig.test.ts, server/src/http/jobsInteractionDeps.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreen.ts (only the serverFiles input and its exclusion)
- server/src/http/jobsDomTestPreload.test.ts (new)
- server/src/jobs/taskRedGreen.test.ts (append one direct test for serverFiles only; no existing line changed)
- server/src/http/*.test.ts and server/src/jobs/*.test.ts — ONLY made-up model answer text as described in 8, expect lines unchanged, each listed

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR184).
- Do not introduce dependencies. Do not weaken tests. Do not change any prompt text.
- The server suite is large: never run the whole suite; run only the groups below, each in the foreground.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts src/jobs/taskRedGreen.test.ts && bun test src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts && bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts per group)
- Test result
- Made-up answer edits (or "none"), and the grep result from 8
- Unresolved issues
