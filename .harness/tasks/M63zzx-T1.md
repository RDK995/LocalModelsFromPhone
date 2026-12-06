TASK M63zzx-T1 — find the cause of each of the 7 failing runner tests (diagnosis only, no fix)

Tier: Mid (sonnet). Routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="bisection with a clear oracle (the test files' pass/fail per commit); no production change"

Goal:
For each of 7 tests that fail at HEAD (adff7097) and already failed at 86aa82ca, find the commit that introduced the failure and the mechanism, and write it to .harness/evidence/M63zzx/causes.md. Do not fix anything.

The 7 tests (repo /Users/ryankenny/Projects/CodingHarnessv2):
server/scripts/e2e-runner.test.ts:
 1. M63zj-AC1/AC2/AC3 from the command line (seen: feature paused 'The checks fix-up (feature checks for job 1) did not fit the expected form 3 times')
 2. M63zj-AC3 run folder report (seen: Result FAIL)
server/scripts/e2e-runner-failures.test.ts:
 3. M63zk-AC1 stuck job (seen: feature.jobs[0] undefined)
 4. M63zk-AC1 stopped job (seen: 120 s timeout, ConnectionRefused 127.0.0.1:65000)
 5. M63zk-AC2 stall
 6. M63zk-AC2 refused route (the 401 test near :295, 'could not reach the server')
 7. plan guard M63zk-AC2 (ConnectionRefused)
Previous record of the failing run: .harness/evidence/M63zzw-T2-baseline-verifier.log.
Unverified hypothesis from planning (test it, do not assume it): the check-menu changes in milestones M63zzu/M63zzv changed what the server asks the model for, and the runner tests' stub model does not answer in the new expected form. 127.0.0.1:65000 is the tests' own stub, not a real server.

Method:
- Find a commit where each file passed (git log -- server/scripts/e2e-runner*.test.ts server/scripts/e2e-runner*.ts and the server code they exercise; commit messages name milestones M63zj, M63zk, M63zu, M63zv...). Bisect between it and 86aa82ca.
- NEVER git checkout/switch/stash/reset in the main working tree: it holds uncommitted work that is not yours. Use detached worktrees instead: `git worktree add --detach /tmp/m63zzx-bisect/<sha> <sha>`, then `cd /tmp/m63zzx-bisect/<sha>/server && bun install` (downloads from the normal registry are allowed), run the test file there, and `git worktree remove --force /tmp/m63zzx-bisect/<sha>` when done with it. Run one test run at a time (tests use fixed ports).
- Run server tests in the foreground only, one or two files per command, with `bun test <file>` from the server dir; you may filter with `-t '<name>'`. Never background a command. Never run the whole suite.
- Never contact 127.0.0.1:7789 (the owner's real server) and never start the fix-loop driver (server/scripts/e2e-driver*).
- An untracked file server/scripts/e2e-runner-package.test.ts exists in the main tree (never committed). Note whether it could affect these tests (e.g. shared ports/dirs when files run together); do not modify, adopt or delete it.
- If several tests share one cause, say so.

Acceptance Criteria:
- .harness/evidence/M63zzx/causes.md has, for each of the 7 tests: the last good commit and the first bad commit (sha + subject), the exact command and exit/pass-fail seen at each, and the mechanism (file:line of the code that changed and why the test now fails), plus a proposed fix location that changes test-loop code or test stub fixtures (stub model replies, stub server setup) and NOT any expect(...) line.
- Includes the HEAD run of both files (pass/fail counts) from the main tree.
- If some test's fix would require changing or removing an expect line, say so explicitly for that test.

Relevant Files:
- server/scripts/e2e-runner.test.ts, server/scripts/e2e-runner-failures.test.ts, server/scripts/e2e-runner*.ts and whatever stub/fixture helpers they import
- .harness/evidence/M63zzw-T2-baseline-verifier.log

Files Allowed To Change:
- .harness/evidence/M63zzx/causes.md (new)

Constraints:
- Follow existing repository patterns. Do not change any source or test file. Do not commit.
- Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts ; bun test scripts/e2e-runner-failures.test.ts   (expected: still failing - diagnosis only)

Return:
- Summary (one line per test: cause, introducing commit)
- Files changed
- Tests run
- Test result
- Unresolved issues
