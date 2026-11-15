TASK M63zzzzzy-T1b  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: rename a file in one new test so it matches criterion wording; assertions unchanged)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).

Context: T1 (commit 137e28af) added server/src/http/jobsRedAlreadyDoneServerFiles.test.ts. Its set-up task writes src/App.ts, but criterion
M63zzzzzy-AC1 says "a set-up task commits src/App.tsx". The worker used .ts because importing a .tsx failed the project typecheck with TS6142
(the kit's tsconfig has no "jsx" setting).

Goal: make the test's set-up task write and commit src/App.tsx (and task 2 list src/App.tsx), keeping every assertion the same.
To make the typecheck accept it, have the test's set-up (e.g. task 1's fake-worker edits, or the test's project preparation before the job,
whichever is simpler and realistic) give tsconfig.json `"jsx": "react-jsx"` (or "preserve") under compilerOptions; App.tsx may stay plain
TypeScript with no JSX elements if that avoids needing react types. If App.tsx cannot work without changing jobs.ts or the kit, return BLOCKED
with the exact error instead.

Acceptance Criteria:
- grep shows the test uses "src/App.tsx" and no longer "src/App.ts\"" for the set-up file.
- All existing expect() lines in that file unchanged (only file names/setup lines change); same number of expect calls (11) or more.
- `bun test src/http/jobsRedAlreadyDoneServerFiles.test.ts` passes (2 pass, 0 fail); TC passes.

Files Allowed To Change: server/src/http/jobsRedAlreadyDoneServerFiles.test.ts
Constraints: only that file; no jobs.ts change.
Tests: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedAlreadyDoneServerFiles.test.ts ; then bun run typecheck (separate foreground calls).
Return: Summary; Files changed; Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
