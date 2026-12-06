# M63zzzw review, cycle 1

Verdict: CHANGES REQUIRED
Scope: SUBSTANTIVE
Baseline 4e1a4af3..HEAD df567383 (branch m63zzzw-dependency-edit-reinstall). Architecture: every change is inside C16 (server/src/jobs). No drift.

| Criterion | Result |
|---|---|
| M63zzzw-AC1 | FAIL (Finding 1) |
| M63zzzw-AC2 | PASS |
| M63zzzw-AC3 | PASS |
| M63zzzw-AC4 | FAIL (Finding 1, commit-time sync clause only) |

Findings: 0 BLOCKER, 1 IMPORTANT, 1 OPTIONAL

## Validation

Re-run from server/, each in the foreground. Full log: .harness/evidence/M63zzzw-review.log
- group 1 (lockfileSync, packageInstall, taskPlanDerive, planAccept, planAcceptSplitGoalFiles, reactPairInstall, planAcceptProjectCommand): 100 pass / 0 fail
- group 2 (jobsDependencyEditSync, jobsLockfileSync): 15 pass / 0 fail
- group 3 (jobsPackages, jobsReactTsconfig, jobsReactPairInstall): 15 pass / 0 fail
- replays (planReplay, redReplay): 16 pass / 0 fail. Plan accepted 40 of 92 (47 context incomplete). Red: good accepted 9 of 13, fake turned down 4 of 4, unlabelled accepted 18 of 30
- `bun run typecheck`: exit 0
- Full suite not run (caller instruction, owner rule 2026-10-18).

## Acceptance criteria

Acceptance Criterion:
M63zzzw-AC1

Implementation Evidence:
server/src/jobs/jobs.ts: manifestTextBefore / syncAfterManifestEdit (~4113-4150), the workTask edit branch (~3391-3404), the refactor edit branch (~3656-3663), and the reuse in guardAndCommit (~4083-4086)

Test Evidence:
server/src/http/jobsDependencyEditSync.test.ts (a)-(f); jobsLockfileSync.test.ts unchanged and passing

Result:
FAIL. The edit-time sync, the ordering before the unit check, the failure as the turn result and the scripts-only case are all built and tested. The clause "the commit-time sync is unchanged" is not met, because the reuse in guardAndCommit lasts beyond the one commit that needed it (Finding 1).

Acceptance Criterion:
M63zzzw-AC2

Implementation Evidence:
server/src/jobs/packageInstall.ts reactPairPartner; server/src/jobs/jobs.ts installPackage (~3825-3855). installCommand body is not in the diff.

Test Evidence:
server/src/jobs/reactPairInstall.test.ts (partner rules, installCommand still one package); server/src/http/jobsReactPairInstall.test.ts:127-143 (command `bun add --exact react@19.0.0 react-dom@19.0.0`, the event detail, nothing extra when react-dom is not listed)

Result:
PASS

Acceptance Criterion:
M63zzzw-AC3

Implementation Evidence:
server/src/jobs/planAccept.ts:127-147 (split mode only, judged on the goals as the model wrote them); taskPlanDerive.ts goalNamesPathAt (the FR182 (3) regex pulled out unchanged)

Test Evidence:
server/src/jobs/planAcceptSplitGoalFiles.test.ts: (a) the 7j7v7s split-2 replay is turned down naming src/main.tsx; (b) own-file goals are accepted; (c) a file only the parent task has is turned down; (d) plan-mode FR182 (3) removal is unchanged

Result:
PASS

Acceptance Criterion:
M63zzzw-AC4

Implementation Evidence:
`git diff --name-status 4e1a4af3..HEAD -- server` lists every test file as A (new); no existing test or fixture was modified and no made-up answers were edited. lockfileSync.ts and the prompts are untouched. The installCommand body is not in the diff. The split prompt and retry count are untouched.

Test Evidence:
Re-run groups: 100/15/15/16 pass, 0 fail. The replay counts match the recorded Baseline. Typecheck exit 0.

Result:
FAIL, only on the clause "the commit-time lockfile sync unchanged". It is the same defect as AC1 (Finding 1); every other clause passes.

## Findings

Severity:
IMPORTANT

Problem:
guardAndCommit reuses a failed edit-time sync for every later commit attempt in the same workTask attempt, not just the first. `failedEditSync` is set when an edit-time sync fails and is only cleared by another dependency-changing manifest edit. A worker that finishes, sees the failure, fixes something else and finishes again gets the same old failure each time, and syncLockfile never runs again. Before this milestone, every finish re-ran the commit-time sync, so a one-off failure such as "registry unreachable" could clear on the next finish. Now it stays failed for the rest of the attempt unless the worker edits package.json again. The same happens if the worker hand-edits the lockfile when it is one of the task's files: the manifest text is unchanged, so the stale failure is reported anyway.

Evidence:
server/src/jobs/jobs.ts:3331 (declaration), :3403 (the only assignment), :3537 (passed on every finish), :4083-4086 (reused with no clearing). jobsDependencyEditSync.test.ts (e) covers only a single finish.

Why it matters:
FR193 (1)/(5), M63zzzw-AC1 and AC4 say the commit-time sync (FR176 (1)) is unchanged. The narrow reuse recorded in Follow-ups is defensible for the first commit straight after an identical failure: the same commands just failed on the same manifest text, and that reuse is what keeps M63zzzf-AC2 (b) at [1, 1]. Reusing it on later finishes is a further behaviour change that no test needed, that the requirement does not allow, and that can leave an unattended job stuck on a transient install failure.

Suggested correction:
Use the stored failure at most once. Clear `failedEditSync` (set it to null) once guardAndCommit has been handed it, or have guardAndCommit report that it consumed it, so later finishes run syncLockfile as before. Also count it as used up if the lockfile changes, or skip the reuse when the lockfile is one of the task's files. Add a job test: the edit-time sync fails, then finish, another turn, and finish again; the second finish must record a fresh frozen-check lockfile_sync run. Record the single-reuse reading of "unchanged" in FR193 (1) or the milestone As-Built, not only in Follow-ups.

Severity:
OPTIONAL

Problem:
Test (b) is titled "marked as an error" but never checks the error flag. Its unit-ordering check is also conditional (`if (unit >= 0)`), so it passes even when no unit check runs. Test (d) has the same conditional.

Evidence:
server/src/http/jobsDependencyEditSync.test.ts, test (b) and test (d)

Why it matters:
No test proves the "marked an error" part of FR193 (1), and the ordering checks in (b) and (d) can pass without checking anything.

Suggested correction:
Assert that the unit check exists (`expect(unit).toBeGreaterThan(-1)`) before comparing positions. Assert the error marking through something observable, for example the worker turn's recorded outcome or error field in model_calls or history, if one is exposed.
