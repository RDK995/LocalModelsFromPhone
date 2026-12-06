TASK M63zzzzz-T3 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: adds two gate families to an existing corpus; may export two existing jobs.ts helpers with no behaviour change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Add the SCENARIO PROPOSAL and SCENARIO REVIEW VERDICT HANDLING gate families (gate names "scenario-proposal", "review-verdict") to the gate decision corpus in server/fixtures/gate-corpus/: one case for each saved scenario-proposal accept/reject decision and each handled scenario-review verdict in the saved runs, gate input as saved, replayed through the current code, right answer from the run's diagnosis. Must include cases for the labelled reviewer scenario-name slips in runs 2026-11-12T14-26-47-866Z-smr8pj and 2026-11-12T17-49-02-346Z-kx2of4 (each case's `slip` field names it, e.g. "smr8pj: labelled reviewer scenario names"; read those runs' diagnosis.md / report.md / run-table.md lines 80 and 82 to see what the slip is and which gate it belongs to).

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221: "the labelled reviewer scenario names (smr8pj, kx2of4)"), 6391-6393 (AC220).
- Milestone `## M63zzzzz` in .harness/milestones.md: criteria M63zzzzz-AC1, AC2, AC3, AC4.

Acceptance Criteria:
- Follow the corpus pattern (README.md, gateCorpus.test.ts, existing collectors): one deterministic collector server/fixtures/gate-corpus/collect-scenarios.ts writing cases/scenario-proposal-*.json and cases/review-verdict-*.json plus its own "left out" part of excluded.md, other families' parts untouched.
- Decision code: server/src/jobs/scenarios.ts (checkProposal :365, validateProposal :438, exported); verdict handling parseVerdict (jobs.ts:743) and checkVerdict (jobs.ts:762), NOT exported. You may add `export` to those two functions in server/src/jobs/jobs.ts (no other change in jobs.ts). If verdict handling also needs logic inline in a caller, you may do a pure extraction (move the existing logic into an exported pure function the caller now calls; same inputs, outputs, events) — only in jobs.ts or scenarios.ts — or leave that part out with reason in excluded.md.
- Labels never guessed: diagnosis.md path + short quote (exact substring after whitespace normalisation as collect.ts does). Unsettled decisions go to excluded.md (run, decision, reason). Cases current code decides wrongly go on known-wrong.json with reason (additions only). Test passes on current code; existing families' cases and counts identical.
- Show each new family can fail: alter one case per new gate, run, confirm it fails naming the case, restore exactly. Report commands and failing lines.
- README.md gets a short section per new family.

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/**
- server/src/jobs/scenarios.ts, server/src/jobs/jobs.ts (around 700-800), their existing tests (grep for parseVerdict/checkVerdict/checkProposal callers)
- .harness/evidence/e2e/2026-*/ (read only), .harness/evidence/e2e/run-table.md

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**
- server/src/jobs/jobs.ts (only `export` on parseVerdict/checkVerdict, or a pure extraction as above)
- server/src/jobs/scenarios.ts (only a pure extraction as above)

Constraints:
- Follow existing repository patterns. No server behaviour change. No prompt text or schema change.
- Do not introduce dependencies. Do not weaken tests; do not relabel or remove any existing corpus case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck
(If jobs.ts or scenarios.ts changed, also run the existing test files that import parseVerdict/checkVerdict callers or scenarios.ts — name them, at most 8 per call.)

Return:
- Summary
- Files changed
- Tests run (with printed count lines)
- Test result
- Case counts per new gate; smr8pj and kx2of4 case ids and their slips; known-wrong and excluded additions
- Fail-demonstration commands and output lines
- Unresolved issues
