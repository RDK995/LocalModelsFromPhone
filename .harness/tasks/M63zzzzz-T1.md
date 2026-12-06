TASK M63zzzzz-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: adds a gate family to an existing corpus format and replay test through an existing exported function, labels from FR179 and run diagnoses)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Add the PLAN AND SPLIT ACCEPTANCE gate family (gate name "plan-accept", kinds "plan" and "split") to the gate decision corpus in server/fixtures/gate-corpus/: one case for each saved job-plan and split-plan accept/reject decision in the saved runs, brought in by REFERENCE to the FR179 fixtures (server/fixtures/plan-replies/replies/<id>.json, never copied), replayed through the current acceptance code exactly as server/src/jobs/planReplay.ts replays it (contextFor + acceptPlanReply via replayAll or the same per-fixture call), right answer taken from FR179 as it stands.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221), 6391-6393 (AC220). FR179 (plan replay) — grep -n 'FR179\]' .harness/requirements.md and read that item.
- Milestone `## M63zzzzz` in .harness/milestones.md: criteria M63zzzzz-AC1, AC3, AC4.

Acceptance Criteria:
- Read server/fixtures/gate-corpus/README.md, server/src/jobs/gateCorpus.test.ts, collect-already-done.ts (the pattern for a family collector) and server/src/jobs/planReplay.ts / planReplay.test.ts first. Add a collector server/fixtures/gate-corpus/collect-plan.ts (deterministic, run from server/ as `bun fixtures/gate-corpus/collect-plan.ts`) that writes cases/plan-*.json and its own "Plan and split acceptance decisions left out" part of excluded.md without disturbing the other families' parts.
- Labels (never guessed): an FR179 fixture whose id is in accepted.json has right answer "accepted" (that is FR179's label). A fixture not in accepted.json becomes a case only where the run's diagnosis.md settles its right answer (cite path + short quote in label_source, exact substring after whitespace normalisation as collect.ts does); otherwise it is a line in excluded.md (run, decision, reason). A fixture FR179 replays as "context incomplete" is handled as the README's context-incomplete rule says (counted, never wrong, listed in context-incomplete.json with reason).
- A case the current code still decides wrongly goes on known-wrong.json with a reason (additions only); the test passes on current code.
- Add one adapter "plan_accept" in gateCorpus.test.ts; the red and already-done families' cases and printed counts stay identical.
- Show it can fail: temporarily alter one plan-accept case's right answer, run the test, confirm it fails naming that case, restore exactly (git diff shows nothing for that file afterwards). Report the command and failing output line.
- README.md gets a short "Plan and split acceptance cases" section (case format, labels, how collect-plan.ts adds a later run).

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/**
- server/src/jobs/planReplay.ts, planReplay.test.ts, planAccept.ts (read only)
- server/fixtures/plan-replies/accepted.json, server/fixtures/plan-replies/replies/*.json (read only)
- .harness/evidence/e2e/2026-*/diagnosis.md, report.md (read only)

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts
- server/fixtures/gate-corpus/**
- (commit only, never edit) untracked files under server/fixtures/plan-replies/replies/ that a case references

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; no non-test server source changes in this task.
- Do not introduce dependencies. Do not weaken tests; do not relabel or remove any existing corpus case.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed (incl. referenced untracked plan-reply fixtures)
- Tests run (with printed count lines)
- Test result
- Case counts (plan / split; accepted / rejected / context incomplete); known-wrong and excluded additions
- Fail-demonstration command and output line
- Unresolved issues
