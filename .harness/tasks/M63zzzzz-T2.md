TASK M63zzzzz-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: adds three gate families to an existing corpus format and replay test through existing exported validators, labels from run diagnoses)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Add the FEATURE PLAN, CHECKS and CHECKS FIX-UP gate families (gate names "feature-plan", "checks", "checks-fixup") to the gate decision corpus in server/fixtures/gate-corpus/: one case for each saved feature-plan accept/reject decision, each checks accept/reject decision, and each checks fix-up outcome in the saved runs under .harness/evidence/e2e/2026-*/, gate input as saved, replayed through the server's current decision code, right answer labelled from the run's diagnosis.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221), 6391-6393 (AC220).
- Milestone `## M63zzzzz` in .harness/milestones.md: criteria M63zzzzz-AC1, AC3, AC4.

Acceptance Criteria:
- Read server/fixtures/gate-corpus/README.md, gateCorpus.test.ts and the existing collectors (collect.ts, collect-already-done.ts, collect-plan.ts) first; follow that pattern: one deterministic collector server/fixtures/gate-corpus/collect-feature.ts (run from server/) writing cases/feature-plan-*.json, cases/checks-*.json, cases/checks-fixup-*.json and its own "left out" part of excluded.md without disturbing other families' parts.
- Find the decisions in the saved runs (feature.json, jobs/*.json, requests.jsonl / real-server.jsonl model replies, report.md, diagnosis.md). The decision functions are in server/src/jobs/featurePlan.ts (validateFeaturePlan :172, validateFeatureReplan :330, validateFeatureChecks :218, keepValidChecks :285; checks fix-up at buildFeatureChecksFixUpPrompt :460 / legacyChecksFixUp :584 / runFeatureChecksFixUp :621) and checkMenu.ts (checkMenuProposal :691). Replay the pure decision on the saved input (for the fix-up: the decision applied to the fixed-up reply as saved — no model call). If a family's decision is only reachable through async model-calling code, you may add a fake deps object in the test that returns the saved reply, or leave that family out with reason in excluded.md.
- Labels never guessed: right answer cites the run's diagnosis.md path + short quote (exact substring after whitespace normalisation, as collect.ts does), or, where the diagnosis says the run's later work proceeded on that accepted plan/checks without fault, an auto-label stated as such in label_source with the quote. Unsettled decisions go to excluded.md (run, decision, reason).
- Cases current code still decides wrongly go on known-wrong.json with a reason (additions only). The test passes on current code; existing families' cases and printed counts stay identical.
- Add adapters in gateCorpus.test.ts for the new gates.
- Show each family can fail: temporarily alter one case per new gate to the wrong answer, run the test, confirm it fails naming that case, restore exactly. Report commands and failing output lines.
- README.md gets a short section per new family (format, labels, collector).

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/**
- server/src/jobs/featurePlan.ts, checkMenu.ts, featureChecks.ts, featureStore.ts (read only) and their existing tests for input shapes
- .harness/evidence/e2e/2026-*/ (read only)

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; no non-test server source changes in this task.
- Do not introduce dependencies. Do not weaken tests; do not relabel or remove any existing corpus case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with printed count lines)
- Test result
- Case counts per new gate (accepted / rejected / other); known-wrong and excluded additions
- Fail-demonstration commands and output lines (one per new gate)
- Unresolved issues
