TASK — M51zzy T4 (read-only diagnosis)

Tier: Top (model opus). Routing: reason_code AMBIGUOUS — six end-of-batch failures across several subsystems; whether each is a code regression, an old test pinning behaviour the 2026-10-24 amendments replaced, or an environment issue is undecided, and the answer decides whether a fix or an owner decision follows.

Goal:
For each of the six failing server tests from the M51zzy T3 end-of-batch run, establish (by running, not by reading only) the first bad commit, the mechanism, and a classification, and write it to .harness/evidence/M51zzy/T4-diagnosis.md. Change no code or test.

Relevant Requirements:
- AC84 (end of batch full suite must pass). AC79-AC83 and FR67, FR69, FR71, FR84 (amended 2026-10-24), FR88 — .harness/requirements.md (grep the ids).
- Decisions entry "Owner-approved edits to existing tests" (.harness/requirements.md ~2472): the 2026-10-24 standing OK lets an existing test be edited ONLY where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces. Anything else needs the owner.

Acceptance Criteria (of this diagnosis):
- Each failure has: test file + test name; first bad commit in 712a7a7..87d7a79 (bisect by running that single file at commits, using `git worktree add` in the scratch dir /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/d28aa365-1963-4b55-a129-6ba5240d7a6a/scratchpad — never checkout/reset/stash the main working tree), or "fails at 712a7a7 too" (pre-existing/environment); the mechanism (what the code now does vs what the test asserts, with file:line); classification, one of:
  OLD_TEST_PINS_REPLACED_BEHAVIOUR (name the FR/AC amendment that replaced it, quote it; say whether it falls inside the standing OK wording),
  CODE_REGRESSION (the batch broke behaviour that is still required; name the requirement),
  ENVIRONMENT (depends on machine state, tools, network, timing; show evidence such as passing at an earlier commit on rerun, or tool output),
  OTHER (explain).
- For each: the smallest proposed fix (which file, test or production) and whether it needs the owner's OK.

Failing tests (from .harness/evidence/M51zzy/suite/full-suite-summary.md and retry-*.log):
1. server/scripts/m51s-check-proof.test.ts — "M51s check proof > runs a TypeScript job both ways through the real checks and writes verdicts and reasons into the output dir only"
2. server/scripts/review-bench.test.ts — "held-out fixtures > good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for"
3. server/src/http/jobsChecks.test.ts — "task checks > M40a-AC2: the failing unit test's assertion text reaches the next worker request without foreign stack frames"
4. server/src/http/jobsMislabelReplay02.test.ts — "M51zza-AC1: sent back to the proposer on the second red-gate run..."
5. server/src/http/jobsPlanReplay01.test.ts — "M51zz-AC3: a third plan attempt follows the two recorded plans..."
6. server/src/http/jobsSettledLabelsReplay02.test.ts — "M51zzm-AC4: the rewrite after the first send-back, labelled new by the proposer, is offered and approved as keeps_working"

Relevant Files:
- .harness/evidence/M51zzy/suite/ (group and retry logs)
- Batch commits: `git log --oneline 712a7a7..8fe67d6` (M51zzt FR88 traps, M51zzu send-back keeps replacement and round, M51zzv shared parser + refused requests, M51zzw fuller failure output (4 000-char trim), M51zzx driver). Likely suspects: FR88 trap check (server/src/jobs/stepTraps.ts) flagging replay fixtures; trimOutput change; failingScenarios parser.
- The last fully green suite: a8a41cf (M51zzr, 1530/0).

Files Allowed To Change:
- .harness/evidence/M51zzy/T4-diagnosis.md (new) and log files under .harness/evidence/M51zzy/T4/
- Scratch worktrees under the scratchpad dir (remove them when done with `git worktree remove`).
- NOTHING else. No code, no test edits.

Constraints:
- Run tests in the foreground only, one file per call, each under the 10-minute cap (`perl -e 'alarm 560; exec @ARGV' bun test <file>` from the worktree's server/ dir; run `bun install` there first if node_modules is missing, or symlink the main server/node_modules).
- Do not touch reports/ or research_notes/ (owner's).
- Keep the report concise: one section per failure plus a summary table.

Tests:
For each failing file, at HEAD: `cd server && bun test <file>` (expect fail), and at the identified parent of the first bad commit (expect pass).

Return:
- Summary (table: # | file | first bad commit | classification | proposed fix | owner OK needed?)
- Files changed
- Tests run
- Test result (PASS = all six diagnosed with run evidence)
- Unresolved issues
