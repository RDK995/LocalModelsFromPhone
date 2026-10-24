TASK — M51zzy T6

Tier: Cheap (model haiku). Routing: reason_code BOUNDED_LOW_RISK — run the existing suite in groups and record counts; no file under change except evidence; result settled by exit codes and counts.

Goal:
Re-run of T3 after T5 (d699844) fixed the six old tests T3's run failed (T3 run: server 1619 pass / 6 fail, .harness/evidence/M51zzy/suite/full-suite-summary.md - the previous run's layout; follow it). HEAD should be 32147fc or later.
End-of-batch validation for AC79-AC83 (AC84): the full server `bun test` suite passes, run as foreground groups whose counts are recorded, plus server typecheck; plus the mobile suite and mobile typecheck.

Relevant Requirements:
- AC84 (.harness/requirements.md; `grep -n 'AC84' .harness/requirements.md`).

Acceptance Criteria:
- M51zzy-AC3: End of batch for AC79-AC83 (AC84): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the batch changed mobile files.

Relevant Files:
- server/ (package.json: "test": "bun test", "typecheck": "tsc --noEmit"); mobile/ (same scripts).
- Template of the expected summary from the last batch: .harness/evidence/M51zzr/suite2/full-suite-summary.md (and the group-*.log / group-files-*.txt / .exit files beside it). Follow the same layout.
- The batch changed no file under mobile/ but changed shared/api.ts, which mobile consumes; run the mobile suite and mobile typecheck anyway (a few seconds).

Files Allowed To Change:
- .harness/evidence/M51zzy/suite2/ (new directory; do NOT modify the old .harness/evidence/M51zzy/suite/: logs, file lists, exit files, full-suite-summary.md)
- Nothing else. Do not edit any code or test. If a test fails, do not fix it — record it.

Constraints:
- The whole server suite takes ~16 min, longer than the 10-minute shell cap. Run it as groups of test files, each group as ONE foreground Bash call, well under the cap (aim <= 5 min per group; e.g. ~8 files per group; known slow files: the red-gate tests — put src/http/jobsRedGate*.test.ts in their own group). NEVER run anything in the background, never use `&`, nohup or run_in_background. One group per Bash call.
- Discover the list first from server/: `find src scripts -name '*.test.ts' -o -name '*.test.tsx' | sort` (match bun's discovery; check for any other test roots such as tests/ and include them) → .harness/evidence/M51zzy/suite2/server-suite-files.txt. Split into group-files-NN.txt.
- Per group, from /Users/ryankenny/Projects/CodingHarnessv2/server: `perl -e 'alarm 560; exec @ARGV' bun test $(cat ../.harness/evidence/M51zzy/suite2/group-files-NN.txt) > ../.harness/evidence/M51zzy/suite2/group-NN.log 2>&1; echo $? > ../.harness/evidence/M51zzy/suite2/group-NN.exit` (bun needs paths prefixed with ./ if it treats them as filters — use `./src/...` form).
- If a group times out (exit 142) split it and re-run the halves.
- After all groups: reconcile — the union of all group-files-*.txt equals server-suite-files.txt (no duplicates, no omissions).
- Then `bun run typecheck` in server/ and mobile/, and `bun test` in mobile/, each logged with exit file.
- Any failing test: re-run that one file alone once, record both results. Do not fix.
- Write .harness/evidence/M51zzy/suite2/full-suite-summary.md: HEAD sha, per-group table (files, pass, fail, exit, seconds), totals, typecheck exits, mobile counts, reconciliation result.

Tests:
The grouped server run above + `bun run typecheck` (server, mobile) + `bun test` (mobile).

Return:
- Summary (totals: server pass/fail/files/groups; typechecks; mobile pass/fail)
- Files changed
- Tests run
- Test result (PASS only if every group exit is 0 with 0 fail, reconciliation identical, both typechecks 0, mobile 0 fail)
- Unresolved issues
