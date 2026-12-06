TASK M63zzzzzb-T2 (tier Top, model opus, reason_code CROSS_CUTTING: the red-stage accept/reject/repair/lock decisions are interleaved with job state transitions across a 6000-line jobs.ts plus taskRedGreen.ts and redLock.ts; extracting them without behaviour change needs judgement about where decision ends and lifecycle begins)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzb-rules.txt first and follow it exactly.

Goal:
The red-stage decision logic in server/src/jobs/jobs.ts (accepting, rejecting, repairing, warning about and locking a red run), the inline red reasons in server/src/jobs/taskRedGreen.ts and the decision in server/src/jobs/redLock.ts become rows of the one red-stage rules table in server/src/jobs/redRules.ts, so no red-stage accept/reject/repair/warn decision or its reason text is made outside that module, with no change in behaviour. redReplay.ts stays replay tooling and replays through the module.

Relevant Requirements:
- FR222 (.harness/requirements.md lines 4550-4554), AC221 (6394-6395); .harness/milestones.md "## M63zzzzzb" (line 3907) criteria AC1-AC3 (AC1 in particular).

Context from earlier tasks:
- M63zzzzza built redRules.ts (37 rows) for the gate, paths, crash, content and test-shape rules; task T1 of this milestone (committed before you) added rows for redEditCheck, redEndings, redIsolation, redMissingImport, redRootRender, redTaskFileImport, redUnrenderedProps. Read redRules.ts first and follow its row shape; do not change the RedRule type.
- Known inline spots from the M63zzzzza review: taskRedGreen.ts red reasons are inline; jobs.ts out-of-task event details (~lines 4655-4659 at that time) are inline. Find all others by reading the red stage in jobs.ts (search for the red stage handlers, lockRedTest/unlockRedTest, send-back/rejection reasons, already-done-needs-red, forced send-back, red install/package blame, out-of-task warning, isolation clash recording, red event detail strings).
- Leave lifecycle in place: job state transitions, persistence, process spawning and HTTP handling stay in jobs.ts; only the decision (which outcome) and its plain reason/detail text come from the table (as pure functions/rows in redRules.ts, or detectors in their own red*.ts module referenced by a row). If a decision cannot be separated from a state transition without changing behaviour, leave it, and list it under Unresolved issues with file:line and why.

Acceptance Criteria:
- Every red-stage accept/reject/repair/warn/lock decision and its reason text in jobs.ts, taskRedGreen.ts and redLock.ts is a row of the table, and the code takes the decision and reason from it.
- Write /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzb-T2-listing.txt: (a) the RED_RULES rows as "id | module | decision" for the whole table; (b) the exact grep commands you used to look for red-stage decisions and reason literals outside redRules.ts in server/src/jobs/*.ts and server/src/http/*.ts (non-test), with their full output, and for every remaining hit one line saying why it is not a red-stage decision (e.g. detector, lifecycle, replay tooling, non-red stage).
- Update the redRules.ts header comment: remove the "Not rows yet" paragraph if nothing is left, otherwise make it list what is left and why.
- Behaviour byte-identical: every event, status, reason, detail, feedback string and HTTP response unchanged; G1 gate count lines and red/plan replay score lines equal the BEFORE log verbatim; 7 known redTaskFileImport failures unchanged and nothing else failing.
- You may add new test() blocks to redRules.test.ts (e.g. requiring rows for the jobs.ts/taskRedGreen/redLock decisions); do not edit or remove its existing expect lines. Existing tests otherwise get import-path edits only. If an existing test cannot pass with import-only edits, STOP and return BLOCKED naming it.

Relevant Files:
- server/src/jobs/redRules.ts, redRules.test.ts, jobs.ts, taskRedGreen.ts, redLock.ts, redReplay.ts (read only unless an import path moves)

Files Allowed To Change:
- server/src/jobs/redRules.ts, redRules.test.ts (new test blocks only), jobs.ts, taskRedGreen.ts, redLock.ts
- server/src/jobs/redReplay.ts and other server/src/jobs/*.ts or server/src/http/*.ts non-test files — import lines and call sites of moved functions only
- existing test files under server/src/jobs/ and server/src/http/ — import lines only
- .harness/evidence/M63zzzzzb-T2-listing.txt (new)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. No behaviour change. Do not touch .harness/ except the listing file.

Tests:
G1, G4, G5, G6, G7, G9 and TC from the rules file, each its own foreground call (G2, G3, G8a, G8b run at review).

Return:
- Summary (rows added: id | module | decision; what was left in jobs.ts and why)
- Files changed; every existing test file edited with exact import lines before/after
- Tests run (per group exit + count lines; G1 gate count lines and replay score lines verbatim vs BEFORE)
- Test result
- Unresolved issues

ADDENDUM (from T1 verification): row `isolation-alone-record` (module redIsolation) added in T1 has a paraphrased constant reason and no code path references it; isolationCheckRecord in redIsolation.ts and the isolation clash handling in jobs.ts still decide outside the table. As part of this task, make the isolation decisions (clash reject/warn in jobs.ts, and the keep/drop-output rule of isolationCheckRecord if it is a decision) real rows the code goes through, or replace that row with ones that are. server/src/jobs/redIsolation.ts is added to Files Allowed To Change; add G3 to your Tests.
