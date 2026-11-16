TASK M63zzzzzzd-T3 — list every off-limits block, repair, decision and allowed-file change of a run's jobs in the e2e run report

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a report section that mirrors the existing FR223 "## Red-test disputes" section (disputeLines) line for line; pure function with a unit oracle, one call site.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly. Note: server/scripts/e2e-runner-package.test.ts is a pre-existing untracked file; leave it alone.

Context:
The server already records these job events (readable from GET /v1/jobs/{id}, event `kind` then example `detail`):
- `off_limits_block`: `task 1: the green check is blocked: every failure is in tsconfig.json, which the task may not change` (server/src/jobs/jobs.ts ~:5342; the prefix before ":" may also be `final checks`)
- `off_limits_repair`: `task 1: repair <name> on tsconfig.json (green check): <outcome>` (jobs.ts ~:5412)
- `off_limits_decision`: `task 1: decided by the review model on tsconfig.json (green check): allow: <reason>` (format from offLimitsDecisionDetail in server/src/jobs/offLimitsDecision.ts; outcome is allow, keep or unreadable)
- `off_limits_file_changed`: `task 1: changed tsconfig.json, allowed by the review model's decision` (jobs.ts ~:5737)
The e2e run report is built in server/scripts/e2e-runner.ts writeRunFolder (~:640-690). FR223 disputes are listed there by the exported `disputeLines(jobRecords)` (~:218-235) under `## Red-test disputes`, only when there is at least one; tested in server/scripts/e2e-runner-disputes.test.ts.

Goal:
1. Add an exported pure function `offLimitsLines(jobRecords: Iterable<[string, unknown]>): string[]` in server/scripts/e2e-runner.ts next to disputeLines: one line per event whose kind is one of the four above, in job order then event order, formatted `- <jobId>: <kind>: <detail>` (a record with no events array has none; an event with no string detail lists `<kind>` with an empty detail, never throws).
2. In writeRunFolder, add a section `## Off-limits blocks and decisions` with those lines, placed directly after the Red-test disputes section and before `## Jobs`, only when there is at least one line (same pattern as disputes).
3. Nothing else in the report changes; a run with no such events produces a byte-identical report to today.

Relevant Requirements:
FR243 (5): "every block, repair and decision (decider, file, outcome, reason) is a job event readable from GET /v1/jobs/{id} and appears in the e2e run report". Milestone criterion M63zzzzzzd-AC4 (verbatim): "Report: each block, repair and decision (decider, file, outcome, reason) is a job event from GET /v1/jobs/{id}, and runner tests show them listed in the e2e run report (AC242, FR243 (5))."

Acceptance Criteria:
- New test file server/scripts/e2e-runner-offlimits.test.ts, modelled on server/scripts/e2e-runner-disputes.test.ts (read it; reuse its setup for a whole-report case if it has one):
  (a) offLimitsLines on two job records with block, repair, decision (allow and keep) and file_changed events, plus unrelated events, returns exactly the expected lines in job-then-event order, the decision line carrying decider (review model), file, outcome and reason;
  (b) a record with no events array and a record with an event lacking detail do not throw;
  (c) the written report.md contains `## Off-limits blocks and decisions` followed by those lines, after `## Red-test disputes` (if present) and before `## Jobs`; and a run with none of these events has no such heading. If disputes test drives writeRunFolder through a runner harness, do the same; if it only unit-tests disputeLines, do (c) the same way the disputes test proves its heading appears.
- Red first: write the test, run it, see it fail (record counts), then implement.

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-offlimits.test.ts (new)

Constraints:
- Do not edit any existing test file. Do not change disputeLines or any existing report line.
- No new dependencies. Short comment citing FR243 (5).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-offlimits.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-warnings.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (function, section placement, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
