TASK M63zzzze-T5

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run one fixed test group at the baseline commit in a throwaway git worktree and at HEAD; record counts; no code change".

Goal:
Decide whether the failure of `M63o-AC2` in server/src/http/featurePauseWayOn.test.ts (60 s timeout, "The feature model's question did not fit the expected form 3 times ... wanted waiting_for_plan_approval", seen twice when run in the 8-file group below at HEAD bc80b0b0) also happens at the milestone's baseline 2c55d813, i.e. whether it is pre-existing or caused by this milestone. Record everything in /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzze-T5-baseline-compare.log.

The group (run from a server/ directory, one bun test command, foreground, Bash timeout 600000):
bun test src/http/featureChecksFreshWriter.test.ts src/http/featureChecksProgress.test.ts src/http/featureChecksRoom.test.ts src/http/featureJobProvesChecks.test.ts src/http/featurePause.test.ts src/http/featurePauseSteps.test.ts src/http/featurePauseWayOn.test.ts src/http/featureReplan.test.ts

Steps:
1. `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree add --detach /tmp/m63zzzze-base 2c55d813` (a separate checkout; it does not touch the main working tree). If /tmp/m63zzzze-base already exists, use a new name such as /tmp/m63zzzze-base2.
2. In /tmp/m63zzzze-base/server run `bun install` (downloads from the normal registry are allowed). If the server needs other packages (look at what /Users/ryankenny/Projects/CodingHarnessv2/server has that the worktree lacks, e.g. a fixtures or mobile dir), note it; do not copy secrets or tokens.
3. Run the group in /tmp/m63zzzze-base/server once. Record counts and every (fail) line verbatim with its error line.
4. Run the group once in /Users/ryankenny/Projects/CodingHarnessv2/server (HEAD). Record counts and (fail) lines.
5. Run `bun test src/http/featurePauseWayOn.test.ts` alone once in /Users/ryankenny/Projects/CodingHarnessv2/server. Record counts.
6. Remove the throwaway worktree: `git -C /Users/ryankenny/Projects/CodingHarnessv2 worktree remove --force /tmp/m63zzzze-base` (only that path) and confirm `git worktree list` no longer shows it.

Files Allowed To Change:
- .harness/evidence/M63zzzze-T5-baseline-compare.log (new); the throwaway worktree under /tmp (removed at the end). Nothing in the main working tree.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featurePauseWayOn.test.ts

Constraints:
- No code or test edits anywhere. In the main repository, no git command that changes anything except `git worktree add/remove` for the /tmp path (no add, commit, stash, checkout, reset, restore, clean, branch).
- Never push; never contact 127.0.0.1:7789; never use launchctl; never copy tokens anywhere.
- Foreground only; never background; no sleep/poll loops.

Return:
- Summary: baseline group counts and fails; HEAD group counts and fails; alone counts; one line: PRE-EXISTING (fails at baseline too), NEW (passes at baseline, fails at HEAD), or INCONCLUSIVE.
- Files changed, Tests run, Test result, Validation Artifact, Result (PASS when all steps ran and were recorded, whatever the outcome; FAIL if a step could not run), Unresolved issues.
