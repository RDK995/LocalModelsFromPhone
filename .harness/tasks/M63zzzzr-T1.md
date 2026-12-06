TASK M63zzzzr-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new parsing helper wired into the red check; small blast radius, clear test oracle)

Goal:
The red check (checkRedStage) turns down a red run when ANY ENOENT read in the bun test output resolves to a path outside the project (worktree), relative paths resolved against the worktree (the cwd of the red run), even when other tests fail for real reasons; the reason names the test file, each outside read's failing test name and the path as written.

Relevant Requirements:
- FR214 / AC213 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR214' and 'AC213'; read those entries in full).
- Milestone: /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, section "## M63zzzzr" (Outcome, Acceptance Criteria, Follow-ups). Read it.
- Diagnosis: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/diagnosis.md (steps 1 and 2 only).

Acceptance Criteria (all six milestone criteria, M63zzzzr-AC1..AC6):
- AC1: A relative ENOENT path ('../package.json' and '../x.txt') in bun red output, mixed with genuine failures (an expect failure and a TypeError), with worktree /work is turned down: the helper returns the outside reads with their test names (the next "(fail)" line after each ENOENT) and the reason starts "Red stage:", names the test file, each test name and each path as written, and says the path is outside the project folder.
- AC2: A relative ENOENT path inside the project ('package.json', 'src/x.txt') mixed with genuine failures is a valid red (helper null); an absolute ENOENT path outside every root mixed with genuine failures is turned down naming its test and path; a path inside either spelling of the root (as given or real path) and a sibling folder with the same prefix (/work2 vs /work) behave as FR189 (4) does today.
- AC3: Run 2026-11-12T08-02-22-353Z-vs5mqp's real red output for job 78026487 task 1 (the 12-test run, 5 pass 7 fail, in /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/jobs/78026487-81d7-4a5c-ad47-09eea0bbe42a.json — that file is NOT tracked by git, so copy the exact red output text into a committed fixture, e.g. server/fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt, and load it in the test) is turned down with a reason naming "package.json start script > package.json contains a start script" and ../package.json.
- AC4: checkRedStage in a git worktree on a test with a Bun.file("../<name>").json() or readFileSync("../<name>") read plus an assertion failure returns ok false with the new reason and records the run (r.runs non-empty, so nothing is protected); a test with a read of a missing file inside the worktree plus an assertion failure stays ok true; a test whose only failure is an absolute outside read is still turned down with a reason containing "Red stage:", the test file, the path and "outside".
- AC5: Existing test files: only the expect lines the owner's one-off OK names may change (see Constraints). List each changed expect line in your return as file:line, old -> new.
- AC6: Plan replay and red replay still pass (run them before your change and after; report the score/summary lines both times); server typecheck passes; focused groups pass, with counts.

Design (from the milestone; follow it):
1. In server/src/jobs/redCrash.ts add a NEW pure exported helper beside outsideEnoentOnly, e.g. `outsideEnoentReads(output: string, roots: readonly string[], cwd: string): { path: string; test: string | null }[] | null`. Use the existing ENOENT_LINE / BUN_FAIL_LINE regexes in that file. For each ENOENT line: resolve the path (path.resolve(cwd, p) for a non-absolute path; absolute as is), normalise trailing slashes, compare with each root exactly as outsideEnoentOnly does (equal, or startsWith root + "/"; so /work2 is not inside /work). For each ENOENT outside every root, the test name is the name in the next "(fail) <name>" line after it (strip the trailing " [0.15ms]" timing), or null if none follows. Dedupe by path+test. Return null when the run has no "(fail)" line or no outside reads. Other error lines (expect failures, TypeError) do NOT make it null.
2. Add an exported reason builder, e.g. `outsideReadsReason(testFile, reads)`: starts "Red stage:", names testFile, and for each read the test name and the path AS WRITTEN (e.g. ../package.json), says it is outside the project folder so the test can never pass, and says to read files by a path from the project root (such as "package.json") or from import.meta.dir. With test null, name the path alone. It must contain the word "outside".
3. In server/src/jobs/taskRedGreen.ts checkRedStage (~line 196-203), replace the outsideEnoentOnly call with the new helper (cwd = worktree, roots = [worktree, realpath(worktree)] as today), returning the same shape `{ ok: false, runs, output: shown, reason: <new reason>, ...added }`. Keep it AFTER the crash and broken-runner checks, in the same position. Leave outsideEnoentOnly and outsideEnoentReason exported and unchanged (their unit tests stay unchanged); drop them from taskRedGreen.ts's import only if unused.
4. New tests in a NEW file server/src/jobs/redOutsideRead.test.ts (AC1, AC2, AC3 unit tests on the helper and reason; AC4 checkRedStage cases in a temp git repo — copy the repoWith/stage pattern from server/src/jobs/taskRedGreenClimbing.test.ts lines 58-81, including the git init/config/commit).

Relevant Files:
- server/src/jobs/redCrash.ts (outsideEnoentOnly at ~145, outsideEnoentReason ~166, regexes ~136-137, BUN_FAIL_LINE defined earlier in the file)
- server/src/jobs/taskRedGreen.ts (checkRedStage, ~186-205)
- server/src/jobs/taskRedGreenClimbing.test.ts (existing FR189 tests; owner-OK case at ~110-115)
- server/src/jobs/redClimbingAliasReplay.test.ts (example of loading a committed fixture)

Files Allowed To Change:
- server/src/jobs/redCrash.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/redOutsideRead.test.ts (new)
- server/src/jobs/taskRedGreenClimbing.test.ts (ONLY the owner-OK'd expect lines, see Constraints)
- server/fixtures/red-outputs/ (new fixture file for AC3)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- OWNER OK (owner, 2026-11-12, word for word "Catch it early (Recommended)"): a one-off OK to change what existing tests in server/src/jobs/taskRedGreenClimbing.test.ts check ONLY in: (a) it "keeps an outside read plus an assertion failure as a valid red" (~line 110-115) — its `expect(r.ok).toBe(true);` becomes `expect(r.ok).toBe(false);` and you may add reason checks and rename the title to say it is turned down; `expect(r.pathsCorrected).toBeUndefined();` stays; and (b) the mixed-error and relative-path expect lines (~42 and ~44) of "is null when another error is mixed in, when nothing failed, or when the path is relative" — but ONLY if you change outsideEnoentOnly itself; the preferred design keeps outsideEnoentOnly unchanged, so lines 42 and 44 should stay unchanged. Every OTHER existing test assertion in every file stays unchanged. If the fix seems to need any other existing assertion changed, stop and return BLOCKED naming it.
- Existing test at taskRedGreenClimbing.test.ts ~92-100 ("turns down a test whose only failure is a read outside the project") must still pass unchanged: the new reason must contain "Red stage:" at the start, "a.test.ts", "/tmp/no-such-dir-zzq/gone.txt" and "outside". Check any other test asserting the old reason text still passes (grep for "every failure in" across server/src).
- Unchanged: crash and broken-runner checks and their order, FR189 (3) path correction, every other red check, green and refactor stages, ladder and split, prompts and schemas.
- Test rules (no exception): focused tests only — the Tests below; never the full suite; if a wider run is needed, foreground groups of ~8 files, never backgrounded. No shell polling loops (no while/until, no sleep-and-check). Never git stash / reset --hard / checkout -- / restore / clean. Do not commit (the orchestrator commits). Never restart com.harness.server; no requests to 127.0.0.1:7789 other than GET. Never copy tokens into any file.
- Red -> Green: write the new tests first and see them fail, then implement.

Tests:
- cd server && bun test src/jobs/redOutsideRead.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redCrash.test.ts src/jobs/redCrashJest.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/taskRedGreen.test.ts
- cd server && bun test src/http/jobsRedCrash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedGreen.test.ts src/http/jobsFailFirst.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Replay score/summary lines before and after
- Each changed existing expect line as file:line, old -> new (and any renamed test title)
- Unresolved issues
- Terminal status: PASS, FAIL, BLOCKED or CONTINUE (with handoff path .harness/tasks/M63zzzzr-T1-handoff.md)
