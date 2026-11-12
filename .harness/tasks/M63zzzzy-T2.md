TASK M63zzzzy-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: adding a second gate family to an existing corpus format and replay test, through an existing exported pure function, with labels from run diagnoses)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzy-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzy-gate-corpus-red-done is checked out).

Goal:
Add the ALREADY-DONE gate family to the gate decision corpus built by task T1: one case for each already-done ending found in the saved runs (a feature job that the server ended as already done, and — where the saved data shows it — the decisions where the already-done check was evaluated and refused), replayed through the server's current already-done decision (alreadyDoneEvidence in server/src/jobs/featureJobs.ts, FR220; and the first-plan base-check refusal if it is an exported pure function), with right answers labelled from each run's diagnosis.md. The replay test prints an "already-done" counts line alongside the red line and fails naming the case on any wrong decision.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221), 6391-6393 (AC220), 4499-4536 (FR220: the already-done rule), 4355-4395 (FR216).
- Milestone section `## M63zzzzy` in .harness/milestones.md: criteria M63zzzzy-AC1, AC3, AC4.

Acceptance Criteria:
- Read server/fixtures/gate-corpus/README.md and server/src/jobs/gateCorpus.test.ts first; follow T1's case format and add an adapter for gate "already-done" in the same test (do not restructure the red family; its cases and counts stay identical).
- Find already-done endings in .harness/evidence/e2e/2026-*/ (feature.json check_runs/plan, jobs/*.json events or states naming already done; report.md and diagnosis.md). Each is a case (input: the minimal feature plan + check_runs + base_check_run + job index the decision needs; right answer: evidence-or-null as the diagnosis settles it; label source path + short quote) or an entry in server/fixtures/gate-corpus/excluded.md (run, decision, reason). The existing fixture server/fixtures/already-done/7ffwv2-feature.json (run 2026-11-12T18-42-25-658Z-7ffwv2, whose job 3 wrongly ended already done before FR220) is brought in or referenced as a case with right answer "not already done".
- A case whose right answer current code still gets wrong goes on server/fixtures/gate-corpus/known-wrong.json (T1's list; only additions for this gate, with reason) — the test passes on current code.
- Report per-run already-done case counts (run id -> cases), the printed count lines, and the excluded entries you added.
- Show it can fail: temporarily alter one already-done case's right answer, run the test, confirm it fails naming that case, restore exactly. Report the command and the failing output line.
- Update server/fixtures/gate-corpus/README.md with the already-done case format (short).

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/** (T1's work)
- server/src/jobs/featureJobs.ts (alreadyDoneEvidence; read only), server/src/jobs/alreadyDoneNeedsRed.test.ts, server/fixtures/already-done/7ffwv2-feature.json
- .harness/evidence/e2e/run-table.md, .harness/evidence/e2e/2026-*/{feature.json,diagnosis.md,report.md,jobs/*.json}

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts
- server/src/jobs/gateCorpus*.test.ts (only if T1 created such a support file)
- server/fixtures/gate-corpus/**

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. No server source outside tests and fixtures changes. No change to existing tests or existing fixtures outside server/fixtures/gate-corpus/.
- Do not introduce dependencies.
- Do not weaken tests; do not relabel or remove any T1 red case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/alreadyDoneNeedsRed.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with printed count lines)
- Test result
- Per-run already-done case counts; known-wrong additions; excluded additions
- Fail-demonstration command and output line
- Unresolved issues
