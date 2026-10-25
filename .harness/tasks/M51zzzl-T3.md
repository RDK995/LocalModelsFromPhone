TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: run the batch's full typechecks and suites in foreground groups and list existing-test edits by git; no code change.

Goal:
Produce the end-of-batch evidence for AC96 (M51zzzl-AC3): server typecheck and the full server `bun test` suite, mobile typecheck and the full mobile `bun test` suite, each with pass/fail counts, plus the list of every existing (pre-batch) test file edited since M51zzzf's Baseline e4fecb5d. Change no code and no test.

Relevant Requirements:
- AC96 (.harness/requirements.md 1708-1712).
- Requirements Decisions entry "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file" (requirements.md ~2667-2697), whose "Existing-test edits made under this standing OK" line (~2693-2696) lists the edits by commit.

Acceptance Criteria:
- M51zzzl-AC3: End of batch for AC91-AC95 (AC96): `cd server && bun run typecheck` and the full server `bun test` suite (in foreground groups) pass, and `cd mobile && bun run typecheck` and the full mobile `bun test` suite pass, with counts recorded; every existing test edited since M51zzzf's Baseline asserted only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff) and each such edit is listed by commit in requirements Decisions.

What to do (all from /Users/ryankenny/Projects/CodingHarnessv2):
1. `cd server && bun run typecheck` — record exit status.
2. Full server suite in FOREGROUND GROUPS. The whole suite takes about 16 minutes, over the 10-minute shell cap, so never run plain `bun test` in server/ at once and never run anything in the background or with `&`. List every test file: `find src scripts -name '*.test.ts' -not -path '*/node_modules/*' | sort` (there are about 166: src/http ~124, src/jobs ~23, others ~19). Split them into groups of explicit file lists, each expected well under 8 minutes (for example: src/http files split into 3-4 alphabetical chunks of ~31-42 files; src/jobs; everything else). Run each group as `bun test <files...>` with a Bash timeout of 600000 ms, tee each group's output to .harness/evidence/M51zzzl-T3-server-group<N>.log, and record each group's pass/fail counts. Confirm the union of the groups is exactly the full file list (record the count). If one group hits the time limit, split it further and rerun only that group.
3. `cd mobile && bun run typecheck`, then `cd mobile && bun test` (about 86 files; expected to fit in one run — if it would not, group it the same way), tee to .harness/evidence/M51zzzl-T3-mobile.log, record counts.
4. Existing-test edits: `git diff --name-status e4fecb5d1959fd5b398244eeee45295b46013201 HEAD -- '*.test.ts' '*.test.tsx'`. For every file with status M, D or R (an existing test changed, as opposed to A for a new one), list `git log --oneline e4fecb5d..HEAD -- <file>` and the diff hunks (`git diff e4fecb5d HEAD -- <file>`), verbatim. Then copy verbatim the "Existing-test edits made under this standing OK" text from .harness/requirements.md and say, for each edited file, which commit in that text names it (or that none does).
5. Write everything (commands, exit statuses, counts per group and totals, the test-edit list and diff hunks, the Decisions excerpt) to .harness/evidence/M51zzzl-T3-summary.md.

Relevant Files:
- server/package.json, mobile/package.json (scripts; read only)
- .harness/requirements.md (read only)

Files Allowed To Change:
- .harness/evidence/M51zzzl-T3-*.log and .harness/evidence/M51zzzl-T3-summary.md (new) only.

Constraints:
- Change no source file and no test file. If anything fails (typecheck error or any failing test), do NOT fix it: record the failing test names and output, and return FAIL.
- Run everything in the foreground; never background, never `&`, never `nohup`, never poll.
- Never git stash, never commit, no live action, no server restart.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && cd ../mobile && bun run typecheck   (plus the full server suite in foreground groups and the full mobile `bun test`, as above)

Return:
- Summary
- Files changed
- Tests run (every group command, with exit status and counts)
- Test result
- Unresolved issues
