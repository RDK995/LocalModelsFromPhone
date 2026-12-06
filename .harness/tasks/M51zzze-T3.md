TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: run the end-of-batch mobile checks and record counts; no code change.

Goal:
Run the end-of-batch check for AC89 (AC90 / M51zzze-AC5) and record the results as evidence. This milestone is the whole batch, so the full mobile suite runs here once.

Relevant Requirements:
AC90 (.harness/requirements.md 1627-1631): "End of batch for AC89: mobile typecheck and the full mobile test suite pass, with counts recorded; no server file changes. ..."
- M51zzze-AC5: End of batch for AC89 (AC90): `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <Baseline> HEAD -- server shared` is empty; every existing mobile test edited asserted only the all-questions-on-one-screen layout, and each such edit is listed by commit in requirements Decisions.

Acceptance Criteria:
- `.harness/evidence/M51zzze/T3-full-mobile.log` holds the complete output of the Tests command below, with its exit status written at the end (e.g. append `EXIT STATUS: <n>`).
- `.harness/evidence/M51zzze/T3-diff-checks.log` holds the output of, run from /Users/ryankenny/Projects/CodingHarnessv2:
  `git diff --stat 977368f1c27871cace36425c0b5b65599c15daeb -- server shared` (expected empty) and
  `git diff --name-only 977368f1c27871cace36425c0b5b65599c15daeb` and the list of those names that existed at 977368f1 and end in `.test.ts` or `.test.tsx` (`git diff --name-only --diff-filter=M 977368f1c27871cace36425c0b5b65599c15daeb -- '*.test.ts' '*.test.tsx'`; expected empty: no existing test edited).
- Report the pass / fail / file counts and both exit statuses.

Relevant Files:
- mobile/package.json (scripts: typecheck = tsc --noEmit, test = bun test)

Files Allowed To Change:
- .harness/evidence/M51zzze/T3-full-mobile.log (new)
- .harness/evidence/M51zzze/T3-diff-checks.log (new)

Constraints:
- Run in the FOREGROUND only, never in the background; the mobile suite takes a few minutes at most (well under the 10-minute shell limit). Do not run the server suite.
- Change no source or test file. If anything fails, do not fix it: report the failing test names and their assertion output and return FAIL.
- Never git stash, never commit. Do not touch untracked files under reports/ or research_notes/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test

Return:
- Summary
- Files changed
- Tests run
- Test result (counts)
- Unresolved issues
