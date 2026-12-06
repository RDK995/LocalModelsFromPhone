TASK — M51zzy T5

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — test/fixture edits across ~13 files, each already diagnosed with a stated fix; must not weaken coverage of still-required behaviour, so not Cheap.

Goal:
The six end-of-batch failures pass, by the smallest test/fixture edits that the diagnosis .harness/evidence/M51zzy/T4-diagnosis.md proposes (read it first, in full), under the 2026-10-24 standing OK (an existing test may be edited only where it asserts behaviour FR69 as amended or FR88 replaces). No production code change.

Relevant Requirements:
- AC84; FR88 trap (4) (module-level state a step changes, not reset per scenario — a `Before` hook reset counts); FR69 as amended (output that fits the 4 000-char cap is sent whole). .harness/requirements.md.
- Precedents already accepted: 7daac4d (fixture gains `Before` reset of its module-level variable), c124d2e (negative assertion of dropped lines removed).

Acceptance Criteria:
- M51zzy-AC3 (partial): these six now pass, each run alone:
  1. server/scripts/m51s-check-proof.test.ts
  2. server/scripts/review-bench.test.ts
  3. server/src/http/jobsChecks.test.ts
  4. server/src/http/jobsMislabelReplay02.test.ts
  5. server/src/http/jobsPlanReplay01.test.ts
  6. server/src/http/jobsSettledLabelsReplay02.test.ts

Relevant Files / exact fixes (from T4-diagnosis.md):
- #1: scripts/fixtures/m51s/good/ TypeScript fixtures caught by trap (4) (diagnosis names 03-ts-greet-hi-impossible.json; trap scan .harness/evidence/M51zzy/T4/trap-scan-fixtures.log also lists good 01 and 02 — fix every m51s fixture the test replays that the scan catches): add a cucumber-js `Before` hook (imported from @cucumber/cucumber as the file already imports Given/When/Then) that resets each module-level `let` the steps change, in the same style as 7daac4d (`git show 7daac4d`).
- #2: scripts/fixtures/review-holdout/{good,bad}/ TypeScript variants h02, h03, h05, h07 (8 files): same `Before` reset. In the BAD variants, preserve exactly the defect each bad variant exists to show (read the variant's metadata/expected review); only add the reset, change nothing else.
- #3: server/src/http/jobsChecks.test.ts line ~167: delete only `expect(next).not.toContain("greet.test.ts:5")` (it asserts dropped lines; FR69 as amended sends fitting output whole; the frame is the task's own test file). Every other assertion unchanged, including the node_modules / foreign-frame check.
- #4-#6: in each test file only (the record files under .harness/evidence or fixtures they load stay UNCHANGED), add a small helper that, before a recorded TypeScript step-definition reply is served to the fake Ollama, inserts a `Before` reset of its module-level `let` variables, so attempt 1 is no longer refused by trap (4) and the test still exercises what it asserts (M51zza-AC1 send-back on the second red-gate run, M51zz-AC3 third plan attempt, M51zzm-AC4 settled label). Assertions unchanged. Check that the red-gate outcomes the tests assert stay the same (the reset must not change which scenarios fail).
- server/src/jobs/stepTraps.ts — read only, to confirm what counts as a reset (typescriptStateTraps, ~145-186).

Files Allowed To Change:
- server/scripts/fixtures/m51s/good/*.json (only those caught by trap 4)
- server/scripts/fixtures/review-holdout/good/* and bad/* for h02, h03, h05, h07 (TypeScript step files / json carrying them)
- server/src/http/jobsChecks.test.ts (one line)
- server/src/http/jobsMislabelReplay02.test.ts, jobsPlanReplay01.test.ts, jobsSettledLabelsReplay02.test.ts
(Adjust paths if the fixtures live elsewhere, but stay within these fixtures/tests; report any path you had to add.)

Constraints:
- No production code change (nothing under server/src/ except the four named test files). No other test edited. Do not weaken tests: no assertion removed except the one in #3; no test skipped.
- Foreground runs only, each under 10 min: `cd server && perl -e 'alarm 560; exec @ARGV' bun test <file>`.
- Also re-run, since they share fixtures: server/src/http/jobsStepDefinitionReview.test.ts, server/src/jobs/stepTraps.test.ts, and `bun run typecheck` in server/.
- Do not commit. Do not touch reports/ or research_notes/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && for each of the six files plus src/http/jobsStepDefinitionReview.test.ts and src/jobs/stepTraps.test.ts: perl -e 'alarm 560; exec @ARGV' bun test ./<file> ; then bun run typecheck

Return:
- Summary (per failure: what changed)
- Files changed
- Tests run (counts per file)
- Test result
- Unresolved issues
