TASK M63zl-T4 — run the stubbed dry run into the evidence folder (FR137, AC134)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run one existing command and report its output; no source change".

Goal:
Run the dry run script added by M63zl-T3 once, for real, writing into .harness/evidence/e2e/dry-run/, and report exactly what it produced.

Relevant Requirements:
- M63zl-AC3 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (the M63zl section). The routine: .harness/e2e/routine.md, its "Dry run" and round-log sections.

Acceptance Criteria:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-dry-run.ts` exits 0 (run it in the FOREGROUND; never in the background).
- .harness/evidence/e2e/dry-run/ then holds two run folders (one PASS for e2e-front-end-screen, one FAIL for e2e-word-count) each with report.md, and the round log with two entries in that order with the later fields pending.
- Save the command's full stdout+stderr to .harness/evidence/M63zl-T4-dry-run.log.

Relevant Files:
- server/scripts/e2e-dry-run.ts (read only), server/scripts/e2e-round-log.ts (read only)

Files Allowed To Change:
- .harness/evidence/e2e/dry-run/ (written by the script only)
- .harness/evidence/M63zl-T4-dry-run.log

Constraints:
- Do NOT edit any source or test file. If the run fails, do not fix anything: report the failure verbatim and return FAIL.
- If .harness/evidence/e2e/dry-run/ already exists with content, report its listing and stop with FAIL (do not delete it).
- NEVER contact 127.0.0.1:7789, never read ~/.phone-models/token, never restart com.harness.server.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-dry-run.ts

Return:
- Summary, Files changed, Tests run (the command and exit status), Test result
- The two run folder paths, the first line(s) of each report.md showing PASS / FAIL and the fail reason
- The round log's path and its full contents verbatim
- Unresolved issues
