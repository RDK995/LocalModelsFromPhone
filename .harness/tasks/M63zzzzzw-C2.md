TASK M63zzzzzw-C2   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK; correction for review cycle 1 finding F2, OPTIONAL)

Read first: .harness/tasks/_M63zzzzzw-rules.txt (session rules, test groups). All of them apply.

Goal:
Correct review finding F2 in `.harness/reviews/M63zzzzzw-cycle1.md` ("Finding 2"). In server/src/http/jobsRedCrash.test.ts, test "AC173 (b),(e): a red test file that crashes on load is sent back and never protected" (~line 180), the projects config file is restored with `writeFileSync(configFile, projects);` only after `waitUntil(...)` succeeds. Make the restore happen in a `finally`, so a timeout cannot leave the typecheck stub in place for later tests.

Required change (setup only):
Wrap the `const id = await approved(...)` and `const job = await waitUntil(...)` lines in `try { ... } finally { writeFileSync(configFile, projects); }`, declaring `job` so the expect lines after it still read it (e.g. `let job: any;` before the try, `job = await waitUntil(...)` inside). Remove the old standalone restore line. Every `expect(...)` line stays byte-for-byte identical and in the same order; no other test changes.

Acceptance Criteria:
- The restore runs in a finally; all expect lines in the file unchanged (check with `git diff -U0 -- server/src/http/jobsRedCrash.test.ts | grep expect` showing nothing).
- The file's tests pass.

Files Allowed To Change:
- server/src/http/jobsRedCrash.test.ts

Note: another task (M63zzzzzw-C1) is concurrently editing server/src/jobs/redRules.ts, redEditCheck.ts and redMatcherMessage.test.ts (maybe taskRedGreen.ts/jobs.ts). Do not touch them. If jobsRedCrash.test.ts fails in a way clearly caused by a half-finished edit there, say so rather than changing anything else.

Constraints:
- Do not weaken tests. Never commit; the orchestrator commits.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
bun test src/http/jobsRedCrash.test.ts
bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Interpretations made
- Unresolved issues
