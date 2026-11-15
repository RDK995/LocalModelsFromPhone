TASK M63zzzzzr-T2b   (tier: Mid, model sonnet, reason NOT_CLEARLY_SPECIFIED - test-only; the Python-project setup inside the existing harness must be discovered from the test files)

Read first: .harness/tasks/_M63zzzzzr-rules.txt (session rules).

Context:
T2 (.harness/tasks/M63zzzzzr-T2.md) implemented the FR234 (2) commit guard in server/src/jobs/jobs.ts (uncommitted in the working tree on top of 0142154f, together with server/src/jobs/importedPackages.ts and its test). Independent verification found two gaps in its TESTS, not in the code:
 1. Packet case (f) "Python project: guard not run" has no test.
 2. Case (e) "no trip" includes a listed package (@cucumber/cucumber) that is NOT present in node_modules, so it does not prove the listed-package skip does the work (an absent package is ignored anyway).
The guard runs only when the project language is "typescript" and <worktree>/package.json exists (read the guard in jobs.ts: grep -n 'put back in the package list before the commit' server/src/jobs/jobs.ts).

Goal:
Add tests only, closing both gaps. Do NOT change server/src/jobs/jobs.ts or importedPackages.ts. If a new test shows the guard DOES act on a Python project, or DOES trip on a listed package present in node_modules, do not fix the code: return Result: FAIL with the failing test name and output.

Exact behaviour to test (in server/src/http/jobsResumeRestorePackages.test.ts, reusing its harness, scripted worker and fake installer; no fixtures added):
 (e2) A TypeScript task whose changed file imports a package that IS listed in package.json AND has node_modules/<name>/package.json present in the worktree -> no packages_restored with "put back in the package list before the commit", no check_failed naming "The package list does not name", and the task commits as today. (Either extend case (e) or add a new case; existing expect lines in the file must stay unchanged.)
 (f) A Python project (createProject with language "python", as other tests in server/src/http do; grep -rn 'language: "python"' server/src/http | head) whose task's changed file is a .ts/.js file (or any file) importing a package present in node_modules/<name>/package.json but absent from any package.json -> no guard event (no "put back in the package list" packages_restored, no "The package list does not name" check_failed) and the task commits as today. If a Python project cannot carry a root package.json/node_modules in this harness without heavy setup, say so and pick the cheapest honest arrangement that still puts an unlisted installed package on disk and an import of it in the changed file; record the choice under Interpretations.
 If the existing harness makes (f) genuinely impossible, return Result: FAIL explaining exactly why instead of a weaker test.

Files Allowed To Change:
- server/src/http/jobsResumeRestorePackages.test.ts

Constraints:
- Do not change any existing expect line in any file (including T1/T2 cases in this file). Do not weaken tests. No new dependencies. Never commit, stash, reset, checkout, restore or clean. Leave server/src/jobs/orkerTurn.ts and all other untracked files alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsResumeRestorePackages.test.ts src/http/jobsPackagesRestore.test.ts src/jobs/importedPackages.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return (write it also to .harness/evidence/M63zzzzzr-T2b-worker.log):
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines, exit statuses)
- New test names
- Interpretations made
- Unresolved issues
- Result: PASS | FAIL
