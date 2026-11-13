TASK M63zzzzzb-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: appends rows to the existing table for seven detector modules, following the pattern M63zzzzza set; no new design)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzb-rules.txt first and follow it exactly.

Goal:
Make the rules in redEditCheck.ts, redEndings.ts, redIsolation.ts, redMissingImport.ts, redRootRender.ts, redTaskFileImport.ts and redUnrenderedProps.ts rows of the one red-stage rules table in server/src/jobs/redRules.ts, decided through it, with no change in behaviour. (The red-stage decisions inside jobs.ts, taskRedGreen.ts and redLock.ts are task T2, not this task.)

Relevant Requirements:
- FR222 (.harness/requirements.md lines 4550-4554), AC221 (6394-6395); .harness/milestones.md "## M63zzzzzb" (line 3907) criteria AC1-AC3.

Acceptance Criteria:
- Read server/src/jobs/redRules.ts first (header comment, RedRule type, ROWS, reject/ruleReason/ruleFeedback) and follow its row shape exactly; do not change the RedRule type.
- Every accept/reject/repair/warn rule those seven modules decide is a row (id, module, detects, decision, reason, optional feedback). Enumerate from the code: e.g. endings corrected (endingsCorrectedDetail/Feedback), missing imports corrected (importsCorrectedDetail/Feedback, missingImportReason), root renders wrapped (rootRendersWrappedDetail/Feedback, rootRenderReason), task-file import (taskFileImportReason), unrendered props (unrenderedPropsReason), edit-check repairs (redEditRepairs), isolation clash/record (isolationCheckRecord and its reason text).
- The reason/detail/feedback text builders move into redRules.ts (or are referenced by the row) and callers get them through the table (reject(id,...), ruleReason(id,...), ruleFeedback(id,...)); the seven modules keep only detection/correction (what is found and the corrected source), no reason text. Remove the "Not rows yet" lines for these seven modules from the redRules.ts header comment (leave the jobs.ts mention for T2).
- Exported names other modules import keep working; moving one is allowed only with import-path updates in importers (jobs.ts imports at lines ~37-51 and existing tests).
- Behaviour byte-identical: every event detail, feedback sentence, rejection reason and corrected source unchanged; G1 gate count lines and red/plan replay score lines equal the BEFORE log verbatim; the 7 known redTaskFileImport failures unchanged and nothing else failing.
- Extend server/src/jobs/redRules.test.ts so it also requires at least one row for each of the seven modules. Adding assertions to redRules.test.ts is NOT allowed for existing ones (it existed at baseline) — add new test() blocks only; do not edit or remove its existing expect lines. Existing tests otherwise get import-path edits only. If an existing test cannot pass with import-only edits, STOP and return BLOCKED naming it.

Relevant Files:
- server/src/jobs/redRules.ts, redRules.test.ts, redEditCheck.ts, redEndings.ts, redIsolation.ts, redMissingImport.ts, redRootRender.ts, redTaskFileImport.ts, redUnrenderedProps.ts
- Importers: server/src/jobs/jobs.ts and existing tests (grep for each moved name)

Files Allowed To Change:
- server/src/jobs/redRules.ts, redRules.test.ts (new test blocks only), redEditCheck.ts, redEndings.ts, redIsolation.ts, redMissingImport.ts, redRootRender.ts, redTaskFileImport.ts, redUnrenderedProps.ts
- server/src/jobs/jobs.ts — import lines and call sites of moved functions only
- existing test files under server/src/jobs/ and server/src/http/ — import lines only

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. No behaviour change. Do not touch .harness/.

Tests:
G1, G2, G3, G4, G9 and TC from the rules file, each its own foreground call (G5-G8 run at review).

Return:
- Summary (rows added: id | module | decision)
- Files changed; every existing test file edited with exact import lines before/after
- Tests run (per group exit + count lines; G1 gate count lines and replay score lines verbatim vs BEFORE)
- Test result
- Unresolved issues
