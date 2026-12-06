TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - job-state recording and two decision rules inside the existing step-definition attempt loop and proposal check of jobs.ts, with job-API tests in the existing scripted-model style.

Goal:
FR155 parts 1 and 2 (milestone M63zzi, criteria AC1-AC3), in server/src/jobs/jobs.ts (and server/src/jobs/redGate.ts only if a small helper belongs there).
Part 1: each red-gate given_when_error whose error is NOT a code crash (not TypeError, ReferenceError, SyntaxError, or a Node argument-type error such as ERR_INVALID_ARG_TYPE) is recorded on the job (step sentence, error first line). Persist it the way the job already persists comparable step-definition/red-gate state (find the existing job field conventions; the M51zq / M51zzp repeat detection ~line 3520-3600 and the mislabel repeat ~line 2040-2120 are the neighbours). A proposal in the FR131 untestable send-back (sendBackUntestable ~line 2201) or any later proposal round that holds such a recorded sentence (arguments filled in, i.e. compare the concrete step text) as a Given or When is invalid and goes back through the EXISTING rejected-attempt path with the reason exactly:
`The step "<sentence>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a Then step instead.`
Part 2: two red-gate runs in a row of the same proposal ending in given_when_error on the same sentence with the same error first line stop the step-definition attempts: call sendBackUntestable when the FR131 send-back is unused, else the job goes stuck with failing_check red_gate and a reason naming the step and that it failed the same way twice before the work. Attempts that did not reach the red gate in between (e.g. failed typecheck/lint/traps) do not break the run. A different error or a different step on the second run keeps today's behaviour (attempts continue).
Unchanged: every other check, the attempt count (4), the hints, the reply formats, the runner, the FR131 single send-back limit. No prompt changes.

Relevant Requirements:
.harness/requirements.md line 2088 (FR155 parts (1), (2), (4)) and line 3334 (AC153 (a)-(c), (e)). Milestone entry .harness/milestones.md `## M63zzi` Outcome "Part 1", "Part 2", "Unchanged", and its Recon note: the existing untestable send-back tests fail with unusable replies that never reach the red gate, and the existing red-gate tests have no two given_when_error runs in a row on the same step, so no existing expect line should change; if building finds one, STOP and return FAIL naming it.

Context from earlier task T1 (same milestone, already committed on this branch): a world-value correction (`this.projectRoot` etc. -> process.cwd()) and a new step trap were added in server/src/jobs/importCorrections.ts / stepTraps.ts and wired at the correctStepFileImports call site in jobs.ts. Do not alter them.

Acceptance Criteria:
- M63zzi-AC1: A test shows a red-gate given_when_error with a non-crash error ("vite.config.ts does not exist", an assertion failure) is recorded on the job with its step sentence and error first line, and a crash error (ERR_INVALID_ARG_TYPE, TypeError, ReferenceError) is not. (Unit test of the classifier/recording, or via the job API.) Name tests "M63zzi-AC1 ...".
- M63zzi-AC2: Through the job API with a scripted model (as the existing server/src/http/jobsUntestableSendBack.test.ts / jobsRedGate.test.ts tests), a job whose Given failed the red gate with a non-crash error and is sent back as untestable gets a rewrite repeating that Given rejected through the existing rejected-attempt path with the stated reason in the next proposer request, and a following rewrite that checks it in a Then is accepted and offered. Name it "M63zzi-AC2 ...".
- M63zzi-AC3: Through the job API, two red-gate runs in a row failing on the same Given with the same error send the checks back as untestable after the second run (fewer than 4 step_definitions calls), and when the send-back was already used the job is stuck with failing_check red_gate and a reason naming the step; a different error or step on the second run keeps today's attempts. Name tests "M63zzi-AC3 ...".
Put new job-API tests in a NEW file server/src/http/jobsImpossibleGiven.test.ts (preferred, so existing files keep their assertions) reusing the fixtures/helpers style of the existing tests.

Red-Green-Refactor: write the tests first and show them failing, then implement.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/redGate.ts
- server/src/http/jobsUntestableSendBack.test.ts, server/src/http/jobsRedGate.test.ts (patterns to copy)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redGate.ts
- server/src/http/jobsImpossibleGiven.test.ts (new)
- a new server/src/jobs/*.test.ts for an AC1 unit test, if you choose a unit test
- any job type definition file the job record lives in (e.g. server/src/jobs/types.ts) if a new persisted field needs a type - name it in your return

Constraints:
- Existing tests' assertions unchanged. Do not commit. Do not touch .harness.
- Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzi-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsImpossibleGiven.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck
(plus your AC1 unit test file if separate. Foreground, generous timeout.)

Return:
- Summary (where the record lives, how 'same proposal' and 'in a row' are decided)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence
- Unresolved issues
