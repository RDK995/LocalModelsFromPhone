TASK M63zzzzza-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: appends rows to the table T1 designed, following its pattern, for the red gate modules)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzza-rules.txt first and follow it exactly.

Goal:
Make the red gate rules from redGate.ts, redGateTypescript.ts and redGatePython.ts rows of the one table in server/src/jobs/redRules.ts (created by task T1, already committed), decided through it, with no change in behaviour.

Relevant Requirements:
- FR222 (.harness/requirements.md lines 4550-4554), AC221 (6394-6395); .harness/milestones.md "## M63zzzzza" (line 3912) criteria AC1-AC3.

Acceptance Criteria:
- Read server/src/jobs/redRules.ts first and follow its row shape and header comment exactly; do not change the row type.
- Every accept/reject/repair/warn rule the red gate decides (each GateFailureKind in redGate.ts and what produces it in redGateTypescript.ts / redGatePython.ts: lint-then-assertions, existing scenario broken / keeps working, replaced step, timeout, given/when error, etc. — enumerate from the code) is a row: id, module, detects, decision, reason (the exact text/detail builder the server produces today: existingScenarioDetail, keepsWorkingDetail and the failure detail strings move to redRules.ts or are referenced by the row).
- runRedGate / runRedGateTypescript / runRedGatePython get each failure's decision and reason through the table (lookup by id), not from inline literals; the three files keep only detection (running the test, parsing output, lint scans). Exported names other modules import (DEFAULT_GATE_TIMEOUT_MS, truncateOutput, OUTPUT_LIMIT, GateInput/GateResult/GateFailure types, runRedGate, lintThenAssertionsTs/Py, givenWhenErrorOf, usesReplacedStep) keep working for jobs.ts, featureChecks.ts, taskChecks.ts, stepDefinitions.ts — moving them is allowed only with import-path updates.
- Behaviour byte-identical: GateFailure kinds, details, output truncation, and every corpus decision unchanged; G1 gate count lines and red replay score line equal .harness/evidence/M63zzzzza-baseline.log.
- Extend server/src/jobs/redRules.test.ts so it also requires at least one row for each of redGate, redGateTypescript, redGatePython (all seven modules now). Adding assertions to this new-in-this-milestone test is allowed; existing tests only get import-path edits. If an existing test cannot pass with import-only edits, STOP and return BLOCKED naming it.

Relevant Files:
- server/src/jobs/redRules.ts, redRules.test.ts, redGate.ts, redGateTypescript.ts, redGatePython.ts
- Importers: server/src/jobs/jobs.ts, featureChecks.ts, taskChecks.ts, stepDefinitions.ts, checkMenu.test.ts, checkMenuPython.test.ts, redGate.test.ts, redGatePython.test.ts, redGateGivenWhen.test.ts (grep for others)

Files Allowed To Change:
- server/src/jobs/redRules.ts, redRules.test.ts, redGate.ts, redGateTypescript.ts, redGatePython.ts
- server/src/jobs/jobs.ts, featureChecks.ts, taskChecks.ts, stepDefinitions.ts — import lines and call sites of moved functions only
- existing test files under server/src/jobs/ and server/src/http/ — import lines only

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. No behaviour change. Do not touch .harness/ (read the baseline log only).

Tests:
G1, G2, G3, G5, G9 and TC from the rules file (G4, G6-G8 run at review), each its own foreground call. Also: cd server && bun test src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuInteraction.test.ts

Return:
- Summary (rows added: id | module | decision)
- Files changed; every existing test file edited with exact import lines before/after
- Tests run (per group exit + count lines; G1 gate count lines and replay score verbatim vs baseline)
- Test result
- Unresolved issues
