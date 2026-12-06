## M63zzzzzzda — The off-limits gate recognises a task's own files when the job worktree path reaches it through a symlink (macOS /tmp -> /private/tmp), so a correct red test is not refused

Status: DONE

### Outcome

Bug fix under FR243 (AC242) found by the M63zzzzzze replay; owner decision 2026-11-16 (answer word for word: "Fix the checker first (Recommended)" - "Add a small extra piece of work that makes the checker understand both folder names, with a test. Then this piece carries on unchanged."). Problem (M63zzzzzze Follow-ups): the off-limits gate (off_limits_block, server/src/jobs/jobs.ts ~5402) refuses the task's own red test src/wordCount.test.ts whenever the job worktree path goes through a symlink: normalisePath (server/src/jobs/offLimits.ts:24-32) strips only the literal projectRoot prefix, bun prints the resolved path (/private/tmp/... for /tmp/..., /private/var/folders/... for /var/folders/...), so the file stays absolute and counts as off limits. Evidence: replay run .harness/evidence/e2e/replay-2026-11-16T18-24-54-321Z-iyl7wq fails with only this refusal; identical replies pass with TMPDIR=/private/tmp (replay-2026-11-16T18-25-37-882Z-5fam8q). Fix: a path under either the literal project root or its symlink-resolved real path (fs.realpathSync, guarded for a root that does not exist) is made project-relative before the off-limits and job-files comparison; the same for job-file entries. Off-limits files stay off limits under either name. Smallest change in server/src/jobs/offLimits.ts (and only where its callers pass the root, if needed); no other gate behaviour change. Deterministic code, no prompt tweak (owner 2026-11-07). Existing test assertions unchanged (standing rule 2026-11-08: only an assertion that checks exactly the behaviour replaced may change, recorded file:line old/new in Follow-ups; any other expect change is a stop for the owner). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step. Built on the current branch m63zzzzzze-replay-known-good (no new branch), because M63zzzzzze resumes on it straight after. Leave the uncommitted M63zzzzzze T3 output alone (server/scripts/e2e-replay*.ts, server/scripts/e2e-scripted-model*.ts, .harness/e2e/known-good/): do not stage, commit, revert or edit it; it belongs to M63zzzzzze.

Owns: none (traces only). Traces to: FR243, AC242, FR244. Depends on: M63zzzzzzd.

### Architecture

C9

### As-Built

.harness/as-built/M63zzzzzzda.md — RECORDED: C16 observed (not claimed); C9 claimed, nothing in diff; 0 edges; 2/2 committed files attributed; claim mismatches 2

### Acceptance Criteria

- [x] **M63zzzzzzda-AC1**: Unit tests (server/src/jobs/offLimits.test.ts, new cases) with a real temp directory reached through a symlink (and the macOS /tmp vs /private/tmp case where present): a task's own file reported under the resolved path is not off limits, an off-limits file (e.g. tsconfig.json, a locked test) is off limits under both the literal and the resolved path; each new test seen failing before the fix (red log in Evidence) (AC242, FR243).
- [x] **M63zzzzzzda-AC2**: Gate level: the off-limits block decision (blockDecision / failurePointers path used by off_limits_block) for a red-test failure printed under the resolved worktree path, the file being the task's own test, does not block; a test shows it (AC242, FR243).
- [x] **M63zzzzzzda-AC3**: Existing test assertions unchanged; focused groups pass with counts recorded: offLimits.test.ts, offLimitsDecision.test.ts, gateCorpus.test.ts and the job route tests that cover off_limits_block; server typecheck passes (AC242, FR243).
- [x] **M63zzzzzzda-AC4**: Check, not a gate on this milestone's code: `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count` with the default TMPDIR, using the uncommitted M63zzzzzze replies as they are, no longer lists off_limits_block; exit and run folder recorded in Evidence (if it fails for any other reason, record it and do not fix it here).

### Baseline

09e8916edbd87be8b679ae8369f6d98095e04fe6 on m63zzzzzze-replay-known-good (no new branch, per this milestone's Outcome: M63zzzzzze resumes on this branch straight after)

### Evidence

- M63zzzzzzda-AC1: 13556c49: 2 new tests in server/src/jobs/offLimits.test.ts describe 'a project root reached through a symlink' (mkdtempSync + symlinkSync; darwin /tmp -> /private/tmp case ran, not skipped): job file under resolved path not off limits; tsconfig.json and lockedChecks entry off limits under both names. Red: .harness/evidence/M63zzzzzzda-T1-red.log (26 pass, 5 fail - all 5 new tests). Green: verifier .harness/evidence/M63zzzzzzda-T1-verifier.log.
- M63zzzzzzda-AC2: 13556c49: blockDecision tests 'bun import failure in the task's own test, printed under the resolved path, is not blocked' and 'assertion mismatch in the locked test printed under the resolved path: not blocked during an attempt, blocked when it has ended' (plus server-file crash still blocked); red in .harness/evidence/M63zzzzzzda-T1-red.log, green in .harness/evidence/M63zzzzzzda-T1-verifier.log.
- M63zzzzzzda-AC3: Verifier .harness/evidence/M63zzzzzzda-T1-verifier.log at 13556c49 content: group 1 offLimits/offLimitsDecision/gateCorpus 202 pass 0 fail exit 0; group 2 seven src/http/jobsOffLimits*.test.ts 34 pass 0 fail exit 0; bun run typecheck exit 0. Existing expect lines: 0 removed (36 at baseline, 54 now).
- M63zzzzzzda-AC4: bun scripts/e2e-replay.ts --feature e2e-word-count, default TMPDIR, uncommitted M63zzzzzze replies: exit 0, 'PASS e2e-word-count: the feature reached done with no refusal'; worker run .harness/evidence/e2e/replay-2026-11-16T18-35-50-352Z-1zwxdc, verifier run .harness/evidence/e2e/replay-2026-11-16T18-38-38-483Z-g1y5za; no off_limits_block in replay.json/replay.md.
- Tasks: T1 - symlink-resolved root in off-limits path matching: Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS; commit 13556c49.

### Validation

Recorded runs (verifier, .harness/evidence/M63zzzzzzda-T1-verifier.log): group 1 exit 0 (202 pass); `cd server && bun test src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsStale.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsRepair.test.ts` exit 0 (34 pass, ~96 s); typecheck exit 0; replay exit 0.

- `cd server && bun test src/jobs/offLimits.test.ts src/jobs/offLimitsDecision.test.ts src/jobs/gateCorpus.test.ts`
- `cd server && bun test src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsStale.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsRepair.test.ts`
- `cd server && bun run typecheck`
- `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count`

### Review

- Cycle 1: PASS, scope SUBSTANTIVE, diff 09e8916e..f8df81fd, tier Mid (sonnet, review floor: only T1, Cheap/haiku); AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran offLimits/offLimitsDecision/gateCorpus/knownRepairs + jobsOffLimitsDecision (213 pass), offLimits.test.ts (31 pass), typecheck, replay (exit 0, no refusal); the other six jobsOffLimits* route files credited from the verifier log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-16 in the top session from the owner's decision on M63zzzzzze BLOCKED (option (a)). 4 criteria; single subsystem (off-limits path matching), no split signals.
- The replay check (AC4) takes over the shell's ~180 s foreground limit at worst (7.4 s seen); it is a script run, not a bun test group; run it as one command and read its result file.
- Branch: built on m63zzzzzze-replay-known-good with no new branch, as this milestone's Outcome directs (M63zzzzzze resumes on it); baseline 09e8916e.
- Not in scope, left as is: the reverse case (path under the literal root when only the resolved root is passed as projectRoot); realpathSync is not cached (a few syscalls per normalisePath call).
- Untracked server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts and server/fixtures/** were in the tree before this milestone; not touched, not committed.
