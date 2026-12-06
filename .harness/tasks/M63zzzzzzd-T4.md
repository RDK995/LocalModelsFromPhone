TASK M63zzzzzzd-T4 — AC checks for the milestone: no existing test assertion changed, no existing prompt/schema/kit change, FR221 replays and focused groups pass with counts, and a criterion-to-test map

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run stated commands and git diffs, record outputs; no production code change.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly. This task changes NO source or test file. If any command fails, do not fix anything: report it and return FAIL.

Context: milestone M63zzzzzzd (Baseline ed7d075178589a49baa61640315288f4b4b9fe65; current HEAD f44eed34 on branch m63zzzzzzd-off-limits-review-decision). Tasks T1 (4b5f9d04), T2 (a9860328), T3 (f44eed34) are committed.

Goal — produce the evidence file /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzzd-T4-checks.log containing, for each step, the exact command, its raw output (test summary lines at least) and its exit status:
1. `git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --stat ed7d0751 HEAD -- . ':!.harness'` and `git diff --name-status ed7d0751 HEAD -- . ':!.harness'`.
2. Existing test files: for every test file (`*.test.ts`) that existed at ed7d0751 and differs at HEAD, list its removed/changed lines (`git diff ed7d0751 HEAD -- <file>`), and state whether any line containing `expect(` was removed or altered. (Expected: only server/src/jobs/offLimitsDecision.test.ts? — check whether it existed at ed7d0751 with `git cat-file -e ed7d0751:server/src/jobs/offLimitsDecision.test.ts`; if it did not, it is new in this milestone.)
3. No existing prompt/schema/kit change: `git diff ed7d0751 HEAD -- kits/` (expect empty) and grep the diff of server/src for changed lines (`-` lines) inside existing prompt strings or reply-schema definitions; report any `-` line in server/src non-test files that touches a string literal containing "You are" or a JSON schema object, verbatim.
4. Focused groups, each its own foreground call from server/ with a 600000 ms timeout (record pass/fail counts and exit status):
   a. `bun test src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsAllow.test.ts src/http/jobsOffLimitsBlock.test.ts src/jobs/offLimits.test.ts src/jobs/offLimitsDecision.test.ts src/jobs/redDispute.test.ts src/jobs/redDisputeVerdict.test.ts`
   b. `bun test src/http/jobsRedDispute.test.ts src/http/jobsRedDisputeReview.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts`
   c. `bun test src/http/jobsGuards.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts`
   d. `bun test scripts/e2e-runner-offlimits.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts`
   e. `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts`
   f. `bun run typecheck`
   If a listed file does not exist, say so and run the rest (do not substitute).
5. Criterion map: for each criterion below, name the test file and test title(s) (grep `it(`/`test(` titles) that exercise it, quoting the title verbatim:
   - M63zzzzzzd-AC1: "Decision call: with no known fix clearing a block, captured model requests show one call to the job's review model with the task, scenario, off-limits file, failure and task diff, not to the worker or the green attempt; a stub "allow" on a locked test unlocks it and a new red test for the same scenario is written through the red gate (fails first; one that passes at once or fails the gate is not locked)"
   - M63zzzzzzd-AC2: "Allow on another file: a stub "allow" for tsconfig.json lets the next attempt change only that file, the change shown in the task's commit and job events, while a change to any other off-limits file is still refused; "keep" and an unreadable answer leave the task going on as today"
   - M63zzzzzzd-AC3: "Once per task: a second block in the same task, and an FR223 dispute after an FR243 decision (and the reverse), open no second decision and the task goes on as today; the worker cannot open or win a decision"
   - M63zzzzzzd-AC4: "Report: each block, repair and decision (decider, file, outcome, reason) is a job event from GET /v1/jobs/{id}, and runner tests show them listed in the e2e run report"
   - M63zzzzzzd-AC5: "Existing test assertions unchanged except FR223 tests changed only where FR243 widens them ...; FR221 gate corpus, red replay and plan replay pass; server typecheck and the focused groups pass with counts recorded"
   Mark any criterion part with no test found as NOT FOUND (do not guess).

Files Allowed To Change:
- .harness/evidence/M63zzzzzzd-T4-checks.log (new) — nothing else

Tests:
The step 4 commands above (a-f), from /Users/ryankenny/Projects/CodingHarnessv2/server.

Return:
- Summary (per step: result; per criterion: tests named or NOT FOUND)
- Files changed
- Tests run (with pass/fail counts per group)
- Test result (PASS only if every group and typecheck exit 0 and steps 2-3 show no existing expect or prompt/schema/kit change)
- Unresolved issues
