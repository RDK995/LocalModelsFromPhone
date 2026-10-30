TASK  (M63zb T4 — routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: two server typecheck errors found by T2, each a one-line type-only fix with no behaviour change for existing paths)

Goal:
Make `cd server && bun run typecheck` exit 0 by fixing exactly the two errors T2 found
(.harness/evidence/M63zb/server-typecheck.log), with no change to tested behaviour.

Relevant Requirements:
- AC126: server typecheck passes with counts recorded.

Acceptance Criteria:
- M63zb-AC2 (typecheck part): `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/http/featureTryAgainNote.test.ts line 161: `decisions(f).at(-1)` -> TS2550 (`.at` not in lib ES2020).
- server/src/jobs/jobs.ts line 939: `headCommitSync(job.worktree.path)` -> TS18047 (`job.worktree` possibly null).
- server/tsconfig.json (read only: target/lib ES2020 — do NOT change it).

Files Allowed To Change:
- server/src/http/featureTryAgainNote.test.ts (line 161 only)
- server/src/jobs/jobs.ts (line 939 only)
- .harness/evidence/M63zb/server-typecheck-after-T4.log, .harness/evidence/M63zb/T4-focused.log (new)

Constraints:
- featureTryAgainNote.test.ts was added in this batch (M63z, c4de3a4d). Change ONLY the expression
  `decisions(f).at(-1)` to an equivalent index access (e.g. take the array once and read
  `arr[arr.length - 1]`). Do not touch any expect(), test name, or other line.
- jobs.ts: keep behaviour identical when `job.worktree` is non-null. Guard only the null case so
  that `roundBase` falls back to undefined, e.g.
  `?? (job.worktree ? headCommitSync(job.worktree.path) : undefined)`. No other edit.
- Do not change tsconfig, do not add `// @ts-ignore`, `as any`, or non-null `!` assertions.
- Do not edit any other source or test file. Do not commit. Never run anything in the background.
- Do not run the whole server suite.

Tests:
cd server && bun run typecheck 2>&1 | tee ../.harness/evidence/M63zb/server-typecheck-after-T4.log; cd server && bun test src/http/featureTryAgainNote.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsLockedCheckResume.test.ts 2>&1 | tee ../.harness/evidence/M63zb/T4-focused.log

Return:
- Summary, files changed, tests run with exit status and pass/fail counts, result, unresolved issues
