TASK M63zzzzzc-T2 (tier Top, model opus, reason_code DIFFICULT_CONCURRENCY: a locked red test is unlocked and relocked inside a running task's attempt ladder (climbLadder in a ~6000-line jobs.ts), interleaved with worktree resets, send-backs, split, owner question and persistence; ordering mistakes change existing paths silently)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzc-rules.txt first and follow it exactly.

Goal:
Wire FR223's dispute into the server's green ladder: when a red/green task's green attempts fail twice in a row with the same failure against its locked red test, the server opens one dispute for that task; the fixed rules (decideDispute, from task T1) are tried; a rule that decides "wrong" unlocks the test and sends the task back to the red stage to write a new red test for the same scenario, which must fail first and pass the same red-stage gate before it is locked; a dispute no rule decides leaves the test locked and the task goes on as today. Prove it with HTTP-level tests over the job routes with a stub model.

Relevant Requirements:
- FR223 (.harness/requirements.md lines 4555-4565), AC222 (6396-6399); .harness/milestones.md "## M63zzzzzc" Outcome and AC1-AC4 (all four).

Context from task T1 (already committed before you; read it, do not redesign it):
- server/src/jobs/redRules.ts (and redDispute.ts if T1 created it) export failureSignature(output), sameDisputedFailure(a, b), the DisputeInput interface and decideDispute(input) -> { rule, reason } | null, plus rows dispute-same-failure, dispute-reads-outside, dispute-needs-missing-file, dispute-crash-before-assertion, dispute-contradicts-locked-check, each with reason and feedback builders. Use the row builders for every event detail and red-stage feedback text (FR222: no dispute decision or reason text outside the table).

Where things are (jobs.ts at 677416ca; line numbers may have shifted slightly):
- climbLadder jobs.ts ~3030-3154 (the attempt loop; Ladder ~524-535; RunContext ~537-560: redTests holds a task's locked red test, redGoBacks, clashMemory, forcedRedTests).
- sendRedTestBack ~3159-3178: the existing way a locked test goes back to red (unlockRedTest, reset worktree, remove test file, delete ctx.redTests/clashMemory, attempts -= 1, ladder.failure = feedback). Reuse its mechanics for a rule-decided dispute, but a dispute must not consume or be blocked by the existing go-back budgets (ctx.redGoBacks, scenarioClashes) unless you show that sharing them is required to keep existing tests' behaviour; record your choice.
- Refused green edit to the locked test: jobs.ts ~3672 (refusedTestEdit). That refusal must stay exactly as today.
- Red stage, red gate and locking: workTask's stage selection ~3502-3511, red prompt ~3567, checkRedStage (taskRedGreen.ts), lockRedTest (redRules.ts ~927). A rewritten test goes through this same path unchanged: must fail first, red gate, then lock. A new test that passes at once or fails the gate is not locked (existing behaviour; show it in a test).
- Events: job.events.push({ at, kind, detail }); readable from GET /v1/jobs/{id} (server/src/http/jobRoutes.ts ~195).
- HTTP test patterns with scripted stub replies: server/src/http/jobsRedSendBack.test.ts, jobsRedGreen.test.ts, jobsRedForcedSendBack.test.ts.

Behaviour to build:
1. Trigger: after a failed attempt of a red_green task whose red test is locked (ctx.redTests has the task), when this attempt and the immediately previous attempt were both green-stage attempts against the same locked test content (same sha256) and sameDisputedFailure(previous output, this output) holds, and the task has had no dispute yet. Decide the exact place in climbLadder (before the n===2 fresh retry / locked-check rung / split / question as needed) so that: the dispute happens right after the 2nd such attempt; existing paths are unchanged whenever no dispute qualifies; a refused-edit send-back (result.sendBack) still takes precedence. Explain the placement in a code comment.
2. At most one dispute per task (keyed so that a split sub-task or a resumed run cannot open a second for the same task; a persisted check against job events is acceptable). The worker cannot open one: only the server's ladder does, from attempt outputs.
3. Open: event kind "red_test_dispute" (detail from the dispute-same-failure row). Decide: event kind "red_test_dispute_decided" with detail naming the decider (the rule id, or "none") and the outcome ("wrong: the test is unlocked and a new red test is written for the same scenario" / "undecided: the test stays locked").
4. Rule decides wrong: unlock the test (unlockRedTest), return the task to the red stage for the same scenario with the row's feedback, so the new test must fail first and pass the red gate before lockRedTest locks it again. Build DisputeInput from the job: testFile/testContent of the locked test, projectRoot = worktree, jobFiles = union of the plan tasks' files, output = this attempt's output, otherLockedTests = the job's other protected tests' current contents.
5. No rule decides: the test stays locked; the ladder continues exactly as it would have without the dispute (only the two events are added).
6. After the dispute, a further qualifying failure opens no second dispute and the task goes stuck or asks as today.

Acceptance Criteria (each with an HTTP test in a new file server/src/http/jobsRedDispute.test.ts, driving the job over the job routes with a stub model, reading events from GET /v1/jobs/{id}):
- AC1: a dispute is opened after 2 green attempts in a row with the same failing assertion or error against the locked red test; none opened when the failure differs between the two attempts.
- AC2: for each of the four rules, the wrong test is unlocked and a new red test for the same scenario is written, which fails first and passes the red-stage gate before it is locked (show the new test's lock with its new sha256 and a red_passed-style event); and a rewritten test that passes at once, or fails the gate, is not locked.
- AC3: a second qualifying failure after the dispute opens no second dispute and the task goes stuck or asks as today; a worker edit to the locked test is refused as today (and opens no dispute by itself); a dispute no rule decides leaves the test locked (same sha256).
- AC4: each dispute's events (opened; decided with decider and outcome) are readable from GET /v1/jobs/{id}.
- No existing test assertion changed; if an existing test fails because of the dispute, STOP and return BLOCKED naming it and why.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/redRules.ts (and redDispute.ts if present), server/src/jobs/taskRedGreen.ts, server/src/http/jobRoutes.ts, the HTTP tests named above.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts and server/src/jobs/redDispute.ts (only to add what wiring needs, e.g. a row's builder argument; do not change T1's rule semantics without saying why)
- server/src/http/jobsRedDispute.test.ts (new)
- server/src/jobs/redDispute.test.ts (new test() blocks only, if you add builders)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.

Tests (each its own foreground call, from /Users/ryankenny/Projects/CodingHarnessv2/server):
- bun test src/http/jobsRedDispute.test.ts src/jobs/redDispute.test.ts src/jobs/redRules.test.ts
- bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsStages.test.ts src/http/jobsSplitReset.test.ts
- bun test src/jobs/gateCorpus.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/alreadyDoneNeedsRed.test.ts
- bun run typecheck

Return:
- Summary (placement in climbLadder and why; how once-per-task is keyed; go-back budget choice)
- Files changed
- Tests run (each command with pass/fail/expect counts)
- Test result
- Unresolved issues

Carried from T1's verification (do these too):
- Add to server/src/jobs/redDispute.test.ts a test() block where crash output fires a crash (e.g. a ReferenceError in the test file) and also names a missing module that IS in jobFiles, showing dispute-crash-before-assertion does not fire; and the same output with empty jobFiles fires. (T1's near-miss passes only because crashBeforeTests returns null for any "Cannot find module" output; the jobFiles guard at redDispute.ts ~153 is untested.)
- Rule dispute-reads-outside treats a root-slash path such as "/src/x.ts" as outside the project. The repository already has a root-slash test-shape rule (redTestShapeRootSlash) that treats such paths as project-root-relative. If the red stage can lock a test that uses a root-slash project path, make outsideProjectRead not fire for a root-slash path whose project-relative form exists under projectRoot or is in jobFiles, with a test; say what you found either way.
