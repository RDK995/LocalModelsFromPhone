TASK M63zzq-T4 (tier Top, opus, CROSS_CUTTING: red-gate decisions and the task ladder for menu jobs in jobs.ts, tightly coupled with the mislabel send-back, the ladder and the Python path that must stay unchanged)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzq-HARD-RULES.txt first.

Goal:
Make the red gate on a menu job decided by code (FR163 (5)), skip the locked-check rung of the task ladder for a menu job, and keep Python / checkMenu-off unchanged with a `check_menu_not_available` event for a project in a language with no menu while checkMenu is on (FR163 (7)). T3 (commit on this branch) added: JobService.isMenuJob(job) / private menuOf(job) (checkMenu on && menuFor(language)), and writeAndProveMenuChecks in server/src/jobs/jobs.ts (interim red-gate failure handling: label-only failures -> sendBackMislabelled, anything else -> stuck failing_check "red_gate"; guarded `!rewrite && this.isMenuJob(first)`). Replace that interim handling with the rules below.

Relevant Requirements:
FR163 (5) and (7), AC161 (d), /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2368-2433 (read in full). FR67/FR71 (sendBackLockedChecks), MAX_MISLABEL_SEND_BACKS.

Acceptance Criteria:
- M63zzq-AC4: Through the job API: a "new" check that passes before the work is relabelled keeps_working (`checks_relabelled`) when another "new" check fails properly, and the gate runs again and passes; every "new" check passing sends the checks back through the mislabel send-back, and at the cap the job is stuck naming it; a Then failing with a non-assertion error (a planted menu defect) or a compile error makes the job stuck at once with no further model call; a menu job's task that fails the same scenario on attempts 2 and 3 skips the locked-check send-back and goes to the split; a Python job (until M63zzv) and a TypeScript job with `checkMenu` off behave as today (`check_menu_not_available` for Python until then).
- No existing test's expect line changes.

Design (decided):
1. Red gate on a menu job (in writeAndProveMenuChecks), from the runRedGate result:
   a. A "new" scenario that passed before the work, while at least one other "new" scenario failed properly at a Then (assertion): relabel it keeps_working in the job's proposal/feature, record `checks_relabelled` naming it, re-render the feature file and run the gate once more.
   b. A keeps_working scenario that failed at a Then with an assertion: relabel it "new" the same way (`checks_relabelled`) and run the gate once more.
   c. After one relabel round, if the gate still fails, fall to d/e (no second relabel loop).
   d. Every "new" scenario passes, or a keeps_working scenario fails at a Given or When: existing mislabel send-back (sendBackMislabelled) with the gate's reason, within MAX_MISLABEL_SEND_BACKS; at the cap the job is stuck naming the scenario and the reason.
   e. A compile error, the project's typecheck failing before the work, a Given failing, an undefined / pending / ambiguous step, or a Then failing with a non-assertion error (then_not_assertion): stuck at once naming it, with no model call.
   Read how runRedGate reports these (server/src/jobs/redGate.ts, redGateTypescript.ts: e.g. then_not_assertion) and how the existing relabel code (FR M63zzj "checks_relabelled", grep it) does a relabel — reuse it.
2. Ladder: in climbLadder (grep `sendBackLockedChecks`, the n === 3 rung), for a menu job skip the locked-check send-back and go to the next rung (the split). Record an event or ladder note saying it was skipped for a menu job, matching the ladder's existing event style.
3. check_menu_not_available: when checkMenu is on and menuFor(project.language) is undefined (Python until M63zzv), record one `check_menu_not_available` event (with the language) at proposal time and take today's path unchanged.
4. Tests: new file server/src/http/jobsCheckMenuGate.test.ts modeled on server/src/http/jobsCheckMenu.test.ts (T3) and the existing jobsRedGateLabels.test.ts / jobsMislabelSendBack.test.ts / jobsLadder.test.ts / jobsRedGatePython.test.ts patterns. One test per AC4 clause. For the planted menu defect, write a menu step file in the working copy that differs is not possible (the server rewrites it) — instead plant a defect via a Then whose check throws a non-assertion error (e.g. a directory where a JSON file is expected, or stub menuStepFileContent through a test seam if one exists); pick the least invasive way and say which.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (writeAndProveMenuChecks, climbLadder, sendBackMislabelled, sendBackLockedChecks, proposeScenarios; grep by name)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/redGate.ts, redGateTypescript.ts
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsCheckMenu.test.ts and the tests named in 4

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/checkMenu.ts (additions only)
- server/src/http/jobsCheckMenuGate.test.ts (new)

Constraints:
- checkMenu off and Python behaviour unchanged. No new dependencies. Do not edit existing test files. Do not commit. Do not touch .harness/. Logs under /tmp.
- Red -> Green -> Refactor. If low on context, return CONTINUE with a handoff at /tmp/M63zzq-T4-handoff.md.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsCheckMenuGate.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsLadder.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsLockedCheckSendBack.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / CONTINUE with handoff path)
- Red evidence
- Unresolved issues
