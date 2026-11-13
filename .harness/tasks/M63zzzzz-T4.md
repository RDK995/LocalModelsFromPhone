TASK M63zzzzz-T4 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: one hand-labelled slip case, a coverage test and count printing over an existing corpus)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Finish the gate decision corpus (server/fixtures/gate-corpus/, test server/src/jobs/gateCorpus.test.ts): (1) a case for the c0sinu slip "a server-installed package blamed on the worker" (run 2026-11-09T21-48-31-247Z-c0sinu; read its diagnosis.md and report.md to find which gate decision it is and replay it through that gate's adapter; if no existing adapter covers that gate, add one through an existing exported function); (2) a test asserting the corpus has at least one case for every known slip FR221 lists — Run 37, c5c5u1, r61via, c0sinu (package blamed on the worker), i35hy6, dv17lz, vs5mqp, smr8pj, kx2of4 — by the cases' `slip` field (a fixed list of slip keys in the test, each must match >= 1 case); (3) the test prints a count line for every gate: feature plan, checks, checks fix-up, scenario proposal, review verdict handling, red stage, plan and split acceptance, already-done (a gate with no cases prints 0 and the test fails, so every gate must have cases); (4) README.md "Adding a later run" note covers every collector.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221 slip list), 6391-6393 (AC220).
- Milestone `## M63zzzzz`: criteria M63zzzzz-AC2, AC3, AC4.

Acceptance Criteria:
- c0sinu package-blame case present, labelled from diagnosis.md (path + short quote), `slip` field set; if current code still decides it wrongly it goes on known-wrong.json with reason.
- If any FR221 slip has no case today, find its decision in the run's saved evidence and add a case (labelled from the diagnosis), or, if it truly cannot be replayed, return BLOCKED naming it — do not drop it from the list.
- Count lines for all eight gates printed; the coverage test passes on current code.
- Show the coverage test can fail: temporarily remove one slip case's `slip` field, run, confirm it fails naming that slip, restore exactly.
- Existing cases unchanged in decision and label.

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/**
- .harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/ (read only), .harness/evidence/e2e/run-table.md

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**

Constraints:
- Follow existing repository patterns. No non-test server source changes. Do not introduce dependencies. Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with the printed count lines for all eight gates)
- Test result
- Slip -> case ids table
- Fail-demonstration command and output line
- Unresolved issues
