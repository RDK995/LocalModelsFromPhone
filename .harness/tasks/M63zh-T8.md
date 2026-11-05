TASK M63zh-T8 — pre-mark the FR131 send-back in jobsQueue, jobsStop, jobsRestart (covered class-A edits, assertions unchanged)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — the exact edit is stated per file (copy of the existing covered edit in server/src/http/jobsStuckExits.test.ts:95-100), test-only, oracle is each file passing alone.

Goal:
Since FR131 (commit bf1b68e0) a job whose 4 step-definition attempts all fail is sent back once instead of being made stuck. In these files jobs run on default replies and the tests expect them stuck at their first exhaustion; now they go back to waiting for approval and "x stuck" never comes. Bring them up to FR131 the covered way: mark the one send-back as already used by writing `proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] }` into the job's saved file (<jobsDir>/<id>.json) after the job is proposed and before it is approved. Add NO other change. Do not add, remove or change any `expect(...)` line, any wait/timeout value, any scripted reply, or any test name.

Context:
- Diagnosis with exact edit locations: .harness/evidence/M63zh-T6-diagnosis.md, section "Minimal class-A edits". Read it, then read each file in full before editing.
- Model edit: server/src/http/jobsStuckExits.test.ts:95-100 (helper alreadySentBackOnce) and its call near :230.
- Files and edits (paths under server/src/http/):
  1. jobsQueue.test.ts — helper taking the jobs dir (`join(base, "jobs-a")` for server a, `"jobs-b"` for b, ~:94-105). Call it for every job in the two failing tests ("M42-AC1/AC2: start at once: three approved jobs ..." and "M42-AC1: run on my word: ...": x, y, z, and w) after its `proposed()` and before its approve. Putting the call inside `api(...).proposed()` with the dir passed to `api` is acceptable if it is simpler, provided every other test in the file still passes.
  2. jobsStop.test.ts — helper with jobsDir join(base, "jobs"). Call `alreadySentBackOnce(jobB);` after `jobB = await proposed();` in "Stop during task 2 ..." and `alreadySentBackOnce(d);` after `const d = await proposed();` in "a stopped job is thrown away only with confirmation ...".
  3. jobsRestart.test.ts — helper using the dir of the server in use (`dirs.atOnce.jobsDir` / `dirs.onWord.jobsDir`, ~:84-85). Call it for jobB after `jobB = await a.proposed();` ("a restart while a job is running ..."), for d after `const d = await a.proposed();`, and for q1 and q2 after their `b.proposed()` in "M42-AC3 and M42-AC4: every job keeps its state ...".
- Where names differ, follow the file's own names. The marker only matters at step-definition exhaustion and re-proposal.

Acceptance Criteria:
1. Each of the 3 files passes when run alone (0 fail) inside the 580 s alarm.
2. `git diff` of the 3 files shows only added lines (an import line may change to add readFileSync/writeFileSync/join) — no expect line, timeout, reply or test name removed or changed.
3. Server typecheck passes.

Files Allowed To Change:
- server/src/http/jobsQueue.test.ts
- server/src/http/jobsStop.test.ts
- server/src/http/jobsRestart.test.ts

Constraints:
- No source (non-test) change. No other test file. No commit, no git stash, no checkout/reset.
- Every test run FOREGROUND, Bash timeout 600000, from /Users/ryankenny/Projects/CodingHarnessv2/server: `pgrep -fl "bun test"` must be empty first (if not, report it; do not kill processes you did not start), then `perl -e 'alarm 580; exec @ARGV' bun test <one file>`. One file per run. Never background, never poll.
- If a file still fails after the stated edit, do NOT change any assertion or reply to make it pass: stop and return FAIL with the failing test name and its first error.
- Never touch the live Mac (no server restart, no HTTP to the running server); do not touch reports/ or research_notes/.

Tests:
cd server && bun run typecheck && for f in src/http/jobsQueue.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts; do perl -e 'alarm 580; exec @ARGV' bun test $f; done   (each file on its own, foreground)

Return:
- Per file: the pass/fail counts and exit status of its run
- The diff summary (lines added per file)
- Result PASS / FAIL / CONTINUE (handoff at .harness/tasks/M63zh-T8.md.handoff.md)
