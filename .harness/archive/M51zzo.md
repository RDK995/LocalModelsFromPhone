## M51zzo — A failed lint check shows the worker which rule failed and where

Status: DONE

### Outcome

Fix within the agreed requirements (FR69: failure output trimmed to the failing assertion before it goes back to the model; FR68: a rejected edit is explained back), found by M51zzi try 4's diagnosis (T16, .harness/evidence/M51zzi/try4/diagnosis.md). The FR69 trim (server/src/jobs/trimOutput.ts:23-25) keeps a line only if it matches its FAILURE pattern, which ruff's current format (`E402 Module level import not at top of file` then ` --> src/kit/farewell.py:3:1`) does not, so the worker saw only 'Found 1 error.' (try 4: pytest exit 0 at 16:27:11.763Z, ruff exit 1 at 16:27:15.063Z; try 3: I001). Now the trimmed output of a failed lint check keeps the linter's rule code and message and its file:line:col location, in the task check path and the edit-time lint feedback, with other tools' trimming and the size cap unchanged. Proved offline with a scripted fake Ollama through the server API. End of batch (M51zzn + M51zzo): the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because both change the shared job code just before a live try. No live action, no server restart. After M51zzo is DONE, M51zzi try 5 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 1-3 production files, ~3 worker tasks, one outcome, no live proof); second of two fix milestones from the T16 diagnosis.

Owns: none owned. Traces to: FR68, FR69.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

- .harness/as-built/M51zzo.md - RECORDED: C16 observed, 1 edge, 3/3 files attributed, no claim mismatches

### Acceptance Criteria

- [x] **M51zzo-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: when a task's lint check fails with ruff output in its current format (a `CODE message` line followed by a ` --> path:line:col` line, then 'Found 1 error.'), the next worker message contains the rule code, its message and the path:line:col.
- [x] **M51zzo-AC2**: The same holds for the lint feedback after a worker edit (FR68), and the existing trimming of test, typecheck and scenario output and the trimmed-size cap are unchanged (existing trimOutput tests pass unchanged).
- [x] **M51zzo-AC3**: End of batch (M51zzn + M51zzo): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), plus typecheck; the mobile suite passes if the batch changed mobile files.

### Baseline

a4072b9b607ee73ed44ba262d0adae4b67189cfa on m51zzo-lint-rule-shown

### Evidence

- M51zzo-AC1: server/src/http/jobsLintRuleShown.test.ts 'M51zzo-AC1: a failing task lint check puts the rule code, its message and path:line:col in the next worker message' (POST /v1/jobs + /approve on createServer, scripted fakeOllama; commands.lint prints ruff current format E402 / ' --> src/greet.ts:3:1' / 'Found 1 error.' and exits 1); Red with pre-T1 trimOutput.ts (4562ab6): worker saw only 'Found 1 error.'; verifier .harness/evidence/M51zzo-T2-verifier.log 22 pass/0 fail + typecheck 0 (commit 65400b9). Unit: server/src/jobs/trimOutput.test.ts describe 'trimFailureOutput keeps ruff rule and location (M51zzo)' (3 tests), verifier .harness/evidence/M51zzo-T1-verifier.log 75/0 (commit 3fe211f).
- M51zzo-AC2: server/src/http/jobsLintRuleShown.test.ts 'M51zzo-AC2: a failing lint of an edited file ...' (lint_file 'sh ruff.sh {file}'; the message after the edit contains 'The lint check of src/greet.ts failed', E402, its message and src/greet.ts:3:1); Red reproduced by the verifier. Existing trimOutput tests unchanged (diff additions only, T1 verifier) and passing; trimOutput/stepFileChecks/workerActions/taskChecks 75/0; MAX_TRIMMED_CHARS and FAILURE unchanged (3fe211f adds RUFF_RULE and RUFF_LOCATION only).
- M51zzo-AC3: .harness/evidence/M51zzo/full-suite.md: 18 foreground groups (perl alarm 570) at 65400b9, all exit 0, 1487 pass / 0 fail / 0 skip over 137 files (union = find, diff empty); typecheck 0 (typecheck.log); mobile diff 411a718..HEAD empty, mobile suite not required. Verifier .harness/evidence/M51zzo/M51zzo-T3-verifier.log audited all 18 logs and re-ran groups 15, 17 and typecheck (exit 0); groups 01 and 02 may have run concurrently (both passed). Commit 4c418bd.

Tasks:
- T1 — trim keeps ruff rule + location   Cheap, attempt 1, PASS (3fe211f)
- T1b — header comment correction        Cheap, attempt 1, PASS (bae06cb)
- T2 — API proof, task check + edit      Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION (65400b9)
- T3 — batch full suite + typecheck      Cheap, attempt 1, PASS (4c418bd)

### Validation

- Result: focused trimOutput/stepFileChecks/workerActions/taskChecks 75/0; jobsLintRuleShown + trimOutput 22/0; batch full server suite 1487/0 over 137 files in 18 foreground groups; typecheck 0; mobile unchanged.
- Focused: bun test (from server/) over trimOutput tests and the new lint-feedback tests, plus bun run typecheck.
- End of batch: full server bun test as foreground groups (perl alarm under the 10-min shell cap, as M51zzm), never in the background; mobile suite only if mobile files changed.

### Review

- Cycle 1 (2026-10-22): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone a4072b9..96b2b8c, every criterion graded: AC1-AC3 PASS; findings 0/0/0; reviewer re-ran trimOutput.test.ts + jobsLintRuleShown.test.ts 22/0 + typecheck clean; full suite not re-run (evidence .harness/evidence/M51zzo/full-suite.md, 1487/0).

### Review Cycles

0

### Follow-ups

- Batch suite: groups 01 and 02 may have run concurrently (worker issued them in one tool batch); both passed. Later batch-suite packets should say one group per turn.
- Planning note: Planned 2026-10-22 (M51zzi implementation phase, continuation 2). Size/shape: 3 criteria (run it); shape OK (server API with a scripted fake Ollama).
- Ordering: inserted after M51zzi try 4 and before M51zzi try 5 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T16 diagnosis: M51zzn (split) -> M51zzo (lint output + batch full suite) -> M51zzi try 5 -> M52.
