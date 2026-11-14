# M63zzzzzl-T4 acceptance checks

Baseline: b0c336b4f7fdf73e8773f838a3908c9366cc0d5b
HEAD at run: df192ce46de1b383cced85e1bfa9a65afad696b0 (branch m63zzzzzl-queue-wait-reason)
No source or test file was changed by this task. Only files written: this file and `.harness/evidence/M63zzzzzl-T4-*.log`.

## 1. Existing test files: expect lines

Command: `git diff b0c336b4 HEAD --stat -- '*.test.ts'`

```
server/scripts/e2e-runner-queue-check.test.ts | 129 ++++++++++++
server/src/http/jobsQueueWaitReason.test.ts   | 286 ++++++++++++++++++++++++++
server/src/http/jobsRestart.test.ts           |  14 +-
server/src/http/jobsStartCheckTimeout.test.ts | 153 ++++++++++++++
4 files changed, 580 insertions(+), 2 deletions(-)
```

Baseline existence check (`git cat-file -e b0c336b4:<path>`):
- EXISTED: `server/src/http/jobsRestart.test.ts` (the only existing test file with changes)
- NEW: `server/scripts/e2e-runner-queue-check.test.ts`, `server/src/http/jobsQueueWaitReason.test.ts`, `server/src/http/jobsStartCheckTimeout.test.ts`

Existing test file changed: `server/src/http/jobsRestart.test.ts` (full diff saved to `.harness/evidence/M63zzzzzl-T4-jobsRestart-diff.log`)

expect-line changes (5 lines total, all in this file):
- `jobsRestart.test.ts:405` expect line: `expect(await b.get(\`/v1/jobs/${id}\`)).toEqual(bodiesBefore[id])` -> `expect(withoutWaitReason(await b.get(\`/v1/jobs/${id}\`))).toEqual(withoutWaitReason(bodiesBefore[id]))`. Allowed (the ~405 comparison wrapped in withoutWaitReason).
- `jobsRestart.test.ts:409` expect line: `expect(listAfter.filter((j) => j.id !== x)).toEqual(listBefore.filter((j) => j.id !== x))` -> same expression with `.map(withoutWaitReason)` on both sides. Allowed (the ~409 comparison wrapped in withoutWaitReason).
- `jobsRestart.test.ts:413` new expect line added: `expect((await b.get(\`/v1/jobs/${q1}\`)).waiting_to_start_because).toBe(\`job ${x} (demo) is interrupted\`)`, preceded by comment line 412. Allowed (the new check at ~413).

Setup-only (non-expect) changes in existing test files:
- `jobsRestart.test.ts:32-39`: new helper `withoutWaitReason` (with doc comment at lines 32-37 region) added after `gate`. Allowed (helper ~36-39).
- Comment line 412 (`// FR228 (1): ...`) added before the new expect.

Expect-line VIOLATIONS: NONE. No other existing test file changed.

## 2. New test files added since baseline

Command: `git diff --name-status b0c336b4 HEAD -- '*.test.ts'`

- A `server/scripts/e2e-runner-queue-check.test.ts`
- A `server/src/http/jobsQueueWaitReason.test.ts`
- A `server/src/http/jobsStartCheckTimeout.test.ts`
- M `server/src/http/jobsRestart.test.ts` (modified, not new)

This matches the expected list exactly.

## 3. Prompts and schemas unchanged

Command: `git diff b0c336b4 HEAD --stat` (full output saved to `.harness/evidence/M63zzzzzl-T4-diffstat.log`)

Result: `43 files changed, 3126 insertions(+), 88 deletions(-)`. Of these, 33 are `.harness/` records and evidence; the code-only stat (`-- . ':(exclude).harness'`) is:

```
server/scripts/e2e-driver.ts                  |  34 +--
server/scripts/e2e-runner-queue-check.test.ts | 129 ++++++++++++
server/scripts/e2e-runner.ts                  |  32 ++-
server/src/http/jobRoutes.ts                  |  13 +-
server/src/http/jobsQueueWaitReason.test.ts   | 286 ++++++++++++++++++++++++++
server/src/http/jobsRestart.test.ts           |  14 +-
server/src/http/jobsStartCheckTimeout.test.ts | 153 ++++++++++++++
server/src/jobs/jobQueue.ts                   |  76 ++++++-
server/src/jobs/jobs.ts                       |  41 +++-
shared/api.ts                                 |   2 +
10 files changed, 745 insertions(+), 35 deletions(-)
```

Files under a prompts directory, or whose name contains "prompt" or "schema": NONE changed (`git diff --name-only b0c336b4 HEAD | grep -i -E 'prompt|schema'` returned nothing).

Grep `git diff b0c336b4 HEAD | grep -n '^[+-].*\(SCHEMA\|PROMPT\|prompt\)'`: 300 matching lines (saved to `.harness/evidence/M63zzzzzl-T4-prompt-grep.log`). All 300 are inside `.harness/` evidence logs, task files, `milestones.md`, and archive records (the matches are JSON log fields such as `prompt_eval_count`, not prompt text). Restricted to non-`.harness` paths the same grep returns 0 matches, so no `*_SCHEMA` constant or prompt-text constant in any changed code file changed.

Result: prompts and schemas unchanged in code. VIOLATION: NONE.

## 4. Focused test groups

All runs from `server/`, foreground, one run per group. Full output saved per group.

### a. jobsQueueWaitReason, jobsStartCheckTimeout, jobsQueue, jobsOllamaVersion, jobsModelConfig
- Command: `bun test src/http/jobsQueueWaitReason.test.ts src/http/jobsStartCheckTimeout.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts`
- Exit 0. 46 pass, 0 fail, 964 expect() calls, 5 files.
- Log: `.harness/evidence/M63zzzzzl-T4-group-a.log`

### b. jobsRestart, jobsStop, jobsPackages, featureRecord, featureStop
- Command: `bun test src/http/jobsRestart.test.ts src/http/jobsStop.test.ts src/http/jobsPackages.test.ts src/http/featureRecord.test.ts src/http/featureStop.test.ts`
- Exit 0. 29 pass, 0 fail, 1188 expect() calls, 5 files.
- Log: `.harness/evidence/M63zzzzzl-T4-group-b.log`

### c. e2e runner groups
- Command: `bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-busy.test.ts scripts/e2e-runner-resume.test.ts`
- Exit 1. 32 pass, 2 fail, 2057 expect() calls, 34 tests across 6 files.
- Failing tests (both in `scripts/e2e-runner-busy.test.ts`, both known pre-existing):
  - `e2e runner busy check on the owner's real server (FR136, AC133) > M63zk-AC4: before a run it sends the fake real server GET requests only, waits while it is busy and says so, and starts once it is idle`
  - `e2e runner busy check on the owner's real server (FR136, AC133) > M63zk-AC4: the report says when the real server became busy during the run, and the run still passes`
- Failure excerpt for both: `The checks fix-up (feature checks for job 1) did not fit the expected form 3 times` (the known failure signature).
- NEW FAILURES: NONE.
- Log: `.harness/evidence/M63zzzzzl-T4-group-c.log`

### d. `bun run typecheck`
- Command: `cd server && bun run typecheck` (runs `tsc --noEmit`)
- Exit 0. No errors.
- Log: `.harness/evidence/M63zzzzzl-T4-group-d.log`

### e. planReplay
- Command: `bun test src/jobs/planReplay.test.ts`
- Exit 0. 5 pass, 0 fail, 12 expect() calls.
- Log: `.harness/evidence/M63zzzzzl-T4-group-e.log`

### f. redReplay
- Command: `bun test src/jobs/redReplay.test.ts`
- Exit 0. 11 pass, 0 fail, 25 expect() calls.
- Log: `.harness/evidence/M63zzzzzl-T4-group-f.log`

## Summary

- VIOLATIONS: NONE
- NEW FAILURES: NONE
- Known pre-existing failures observed: 2 (both `M63zk-AC4` in `scripts/e2e-runner-busy.test.ts`, failure text "did not fit the expected form 3 times").
- Test result: PASS (no violation and no new failure).
