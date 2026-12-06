TASK M63zzzzzza-C1 — cycle 1 finding F2 (IMPORTANT): jobsDelete.test.ts M51zzzi-AC4 fails at HEAD

Tier: Top (opus). Routing: reason_code AMBIGUOUS — unclear bug: regression vs timing flake is not known; no settled oracle until diagnosed.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly (it still applies). Finding text: .harness/reviews/M63zzzzzza-cycle1.md, the second "Severity: IMPORTANT" block (F2). Reviewer's output: .harness/evidence/M63zzzzzza-review.log, sections "HEAD isolated rerun" (~line 92-270), "BASELINE e168c1f2 isolated rerun" (~271-425), and the FULL SUITE group at ~520 / FAIL at ~875.

Goal:
Decide, with evidence, whether server/src/http/jobsDelete.test.ts "M51zzzi-AC4" (fails at line 280: a "rest" job's file gained a queue event {"kind":"waiting_to_start","detail":"job <id> (pb) is interrupted"}) is (A) a regression caused by this milestone's diff e168c1f2..cba2dfc3, or (B) a timing flake that also occurs at Baseline e168c1f2. Then:
- (A): find the cause and fix it in this milestone's production code so the test passes reliably, without changing any existing test file.
- (B): change no source file; the evidence log is the deliverable.

Method (required):
1. At HEAD, from server/: run `bun test src/http/jobsDelete.test.ts` 10 times (ten separate foreground calls, or one foreground call per run — no shell loop, no backgrounding), and run the reviewer's full-suite group once: `bun test src/http/jobsCheckOnlyTask.test.ts src/http/jobsChecks.test.ts src/http/jobsCoderModel.test.ts src/http/jobsContainment.test.ts src/http/jobsCutOff.test.ts src/http/jobsDelete.test.ts src/http/jobsDependencyEditSync.test.ts src/http/jobsDomTestPreload.test.ts`. Record pass/fail per run.
2. At Baseline: `git worktree add /tmp/m63za-base-e168c1f2 e168c1f2` (detached; allowed for this task only), install deps in its server/ (`bun install`, registry downloads allowed), and repeat exactly the same runs there. Remove the worktree when finished (`git worktree remove --force /tmp/m63za-base-e168c1f2`).
3. Read the test (around lines 200-285) and the code path that writes "waiting_to_start ... is interrupted" (grep the server/src tree) to explain the mechanism — what makes a rest job's file change during the test — and whether anything in the milestone diff (server/src/http/featureRoutes.ts, server/src/http/jobRoutes.ts, server/src/jobs/featureStore.ts, server/src/jobs/screenKit*.ts) can reach it.
4. If (A), fix with Red→Green: the failing run is the red; record the fix and re-run step 1 at HEAD (10 runs + group) showing it passes.

Relevant Requirements: FR96 / M51zzzi-AC4 (the test's own), M63zzzzzza-AC4 (focused groups pass).

Acceptance Criteria:
- .harness/evidence/M63zzzzzza-C1-diagnosis.log exists holding every command, its exit status and pass/fail counts, for HEAD and Baseline, and a short written mechanism explanation with file:line references.
- Verdict A or B stated with the counts that support it. If the counts do not separate A from B (e.g. fails rarely at both), say so: that is B (pre-existing flake).
- No existing test file changed; no prompt/schema change; kits/ unchanged.
- If (A): `cd server && bun run typecheck` exit 0 and the Tests group below passes.

Relevant Files:
- server/src/http/jobsDelete.test.ts (read only)
- server/src/http/featureRoutes.ts, server/src/http/jobRoutes.ts, server/src/jobs/featureStore.ts, server/src/jobs/screenKit.ts, server/src/jobs/screenKitLay.ts
- the queue code that emits "waiting_to_start" (locate with grep)

Files Allowed To Change:
- .harness/evidence/M63zzzzzza-C1-diagnosis.log (new)
- Only if verdict A: server/src/http/featureRoutes.ts, server/src/http/jobRoutes.ts, server/src/jobs/featureStore.ts, server/src/jobs/screenKit.ts, server/src/jobs/screenKitLay.ts. Any other production file needed → return BLOCKED naming it and why.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not edit any existing test file (any expect change is a stop for the owner → BLOCKED).
- Never commit, stash, reset or switch branch in the main checkout. The temp worktree is the only git mutation allowed, and it must be removed afterwards.
- Every bun test call has an explicit file list, ≤ 8 files, foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsDelete.test.ts

Return:
- Summary (verdict A or B with counts)
- Files changed
- Tests run
- Test result
- Unresolved issues
