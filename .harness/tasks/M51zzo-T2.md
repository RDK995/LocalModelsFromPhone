TASK M51zzo-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new HTTP-level test through the server API with a scripted fake Ollama, following existing jobs API test patterns; no production change expected.

Goal:
Prove through the server API (scripted fake Ollama, no live Mac, no real ruff needed) that when a lint check fails with ruff's current output format, the next worker message carries the rule code, its message and path:line:col — both (A) in the task check path and (B) in the edit-time lint feedback after a worker edit.

Background:
- Task M51zzo-T1 (already committed on this branch) made trimFailureOutput (server/src/jobs/trimOutput.ts) keep ruff's rule line (`E402 Module level import not at top of file`) and location line (` --> src/kit/farewell.py:3:1`). Before it, only `Found 1 error.` reached the worker.
- (A) Task check path: server/src/jobs/taskChecks.ts (~line 214, `trimFailureOutput(raw, input.task.files)`) feeds the failure into the next worker turn via server/src/jobs/jobs.ts (~lines 1935-2107, "The previous attempt failed: ..." / "Its last failure: ...").
- (B) Edit-time feedback: server/src/jobs/workerActions.ts runFileChecks (~line 228): "The lint check of <path> failed (<command>, exit N). The edit stays applied; fix it.\n<trimmed>" appended to the edit's feedback, which goes back to the worker in its next message.
- Make the project's lint command (task-level lint and/or per-file lint_file, whichever the path under test uses) a small script/command in the test project that prints exactly ruff's current format and exits 1, e.g.:
    E402 Module level import not at top of file
     --> src/kit/farewell.py:3:1
      |
    1 | """Farewell."""
    2 |
    3 | import os
      | ^^^^^^^^^
      |

    Found 1 error.
  (adapt the path to the file the scripted worker edits). Find how existing API tests configure project check commands and a scripted fake Ollama — start with server/src/http/jobsChecks.test.ts, server/src/http/jobsSplitNewTest.test.ts, and any test that exercises runFileChecks / lint_file through the API (grep for lint_file in server/src/http/*.test.ts). Copy their setup.

Relevant Requirements:
- .harness/requirements.md FR68 (rejected/failed edit explained back), FR69 (failure output trimmed to the failing assertion).

Acceptance Criteria:
- M51zzo-AC1: Through the server API with a scripted fake Ollama, run without the live Mac: when a task's lint check fails with ruff output in its current format (a `CODE message` line followed by a ` --> path:line:col` line, then 'Found 1 error.'), the next worker message contains the rule code, its message and the path:line:col.
- M51zzo-AC2 (first half): The same holds for the lint feedback after a worker edit (FR68).
Concretely: capture the requests the fake Ollama receives; assert the worker request that follows the failed lint (A: next worker turn after the task check fails; B: the message after the worker's edit) contains "E402", "Module level import not at top of file" and "src/kit/farewell.py:3:1" (or the path you used). Name the tests with M51zzo-AC1 / M51zzo-AC2.

Red check: establish that the new assertions fail without T1's change: temporarily replace server/src/jobs/trimOutput.ts with the pre-T1 version (`git show 4562ab6:server/src/jobs/trimOutput.ts > server/src/jobs/trimOutput.ts`; T1 is commit 3fe211f), run the new test file and see the AC1/AC2 assertions fail, then restore with `git checkout -- server/src/jobs/trimOutput.ts` (that single file only). Report how Red was established and confirm `git diff -- server/src/jobs/trimOutput.ts` is empty afterwards.

Relevant Files:
- server/src/jobs/taskChecks.ts, server/src/jobs/workerActions.ts, server/src/jobs/jobs.ts, server/src/jobs/trimOutput.ts
- the API tests named above

Files Allowed To Change:
- server/src/http/jobsLintRuleShown.test.ts (new)
Nothing else. Do not edit production code or other tests. If the behaviour cannot be shown without a production change, return BLOCKED and say exactly why.

Constraints:
- Follow existing repository patterns. No new dependencies. Do not commit. Never git stash. Foreground only; do NOT run the full server suite (~16 min).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLintRuleShown.test.ts src/jobs/trimOutput.test.ts && bun run typecheck

Return:
- Summary (including how Red was established)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
