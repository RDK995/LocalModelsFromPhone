# M44a review — cycle 2

Verdict: CHANGES REQUIRED

Reviewed: the correction diff `git diff 38557c9c9825e5f743e883b22422ebd832a0d942 HEAD` on m44a-allow-list-containment (HEAD aa7a30a), plus the code it calls.

Validation (run by the reviewer at aa7a30a, appended to `.harness/evidence/M44a-review.log`): server `bun test` 874 pass 0 fail (exit 0), server typecheck exit 0, mobile `bun test` 850 pass 0 fail (exit 0), mobile typecheck exit 0.

Scope: the code files changed are exactly the eight files the fix cycle lists. Each change maps to F1–F5. Nothing outside the cycle-1 findings was changed.

Architecture: no drift. All changes stay in C16 (`server/src/jobs/`) and its API tests.

## Cycle-1 findings: resolution

- F1 (dangling link reached through a directory symlink): RESOLVED. `realTarget` now resolves the link text against `realTarget(dirname(p))`. The reviewer re-ran the cycle-1 reproduction (`a/b/c -> ../..`, `l -> ../../evil.txt`): `resolveInside(wt, "a/b/c/l")` is now refused. Unit tests cover this shape, an inside new-file case, a chain and a loop (workerActions.test.ts).
- F2 (time limit does not stop the process tree): RESOLVED. `run()` now spawns with `detached: true`. It sends SIGTERM and then SIGKILL to the process group, and it stops waiting on the pipes after a grace period. The reviewer ran `bun run slow` with a script whose `sh -c` child sleeps 20 s, using a 1000 ms limit. It returned after 1043 ms with code 143 and `timedOut: true`. A unit test in taskChecks.test.ts and an API test in jobsAllowList.test.ts both assert that the call returns near the limit and the child is dead.
- F3 (absolute, `~` and `..` path arguments): RESOLVED for those lexical forms. The cycle-1 commands are now refused with a reason. This includes `bunx biome format --write /etc/hosts`, `bun test /Users/.../AllianceApp` and `ruff format ../../x`, and also `--flag=value`, `-fvalue`, `./..` and backslash forms. One gap remains: a path that goes through a symlink (Finding 1 below).
- F4 (owner script-path commands refused for named checks): RESOLVED. `runCheckAction` now runs the allow-list only on `unit`. Unit tests show that `./scripts/lint.sh` runs as a named check, while a free-form run or a planner `unit_test_command` with a script path is still refused.
- F5 (unused test variables): RESOLVED.

## Acceptance criteria

Acceptance Criterion:
M44a-AC1 — API tests with a scripted fake Ollama: a worker request to run `git push`, `git merge`, `git rebase` onto another branch, a network command (e.g. `curl`), or any command outside the allow-list is refused with a reason and not run; an allowed command runs with the job worktree as its working directory and is killed at its time limit, which is recorded with its exit status.

Implementation Evidence:
server/src/jobs/allowList.ts `checkCommand` / `reachesOutside`; server/src/jobs/workerActions.ts `runCommandAction`, `runCheckAction`, `runAllowed`; server/src/jobs/taskChecks.ts `run()` (process-group kill, pipe grace).

Test Evidence:
server/src/http/jobsAllowList.test.ts: the existing refusal, cwd and time-limit cases, plus the new "allowed bun run script whose child outlives the limit is stopped near the limit, child included, and recorded" case and the new outside-path refusal case. server/src/jobs/taskChecks.test.ts "run time limit". server/src/jobs/allowList.test.ts. The reviewer's reproduction (1043 ms against a 1000 ms limit).

Result:
PASS

Acceptance Criterion:
M44a-AC2 — API tests: no job action writes outside its worktree (a read or edit of a path outside it, including through `..` or a symlink, is refused).

Implementation Evidence:
server/src/jobs/workerActions.ts `resolveInside` / `realTarget` (read, search and edit). For command actions, `reachesOutside` in allowList.ts, which is lexical only.

Test Evidence:
server/src/http/jobsContainment.test.ts; the `resolveInside containment` block in workerActions.test.ts, including the new F1 cases; the new API case refusing `bunx biome format --write <absolute outside path>`.

Result:
FAIL. Read, search and edit actions are now contained, including through symlinks. A command action is not. If a model-text argument goes through a directory symlink in the worktree that points outside, it passes the allow-list, and the allowed tool then runs or writes outside (Finding 1).

Acceptance Criterion:
M44a-AC3 — All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

Implementation Evidence:
The whole change set at aa7a30a.

Test Evidence:
Reviewer run, `.harness/evidence/M44a-review.log`: server 874 pass 0 fail, tsc exit 0; mobile 850 pass 0 fail, tsc exit 0.

Result:
PASS

## Findings

### Finding 1

Severity:
IMPORTANT

Problem:
Command arguments from model text are screened only by their text (`reachesOutside`: absolute, `~`, `..`). A relative argument that goes through a directory symlink in the worktree, where the symlink points outside, passes the check. The allowed tool then reaches the symlink's real target outside the worktree. This is the same symlink route that `resolveInside` closes for read, search and edit, but here it is open for commands.

Evidence:
server/src/jobs/allowList.ts `reachesOutside` / `checkCommand`; server/src/jobs/workerActions.ts `runCommandAction`, which calls only `checkCommand` before `runAllowed`. Reviewer reproduction: a worktree `wt/` with `wt/link -> ../outside`, where `outside/a.test.ts` writes `outside/marker`. `checkCommand(["bun","test","./link/a.test.ts"], …, "typescript")` returned `{"ok":true}`. Running `bun test ./link/a.test.ts` with cwd `wt/` ran the outside test, and `outside/marker` was created. `bunx biome format --write link/<file>` and `ruff format link/` pass the check the same way.

Why it matters:
M44a-AC2 says no job action writes outside the worktree, including through a symlink. FR63 says a job never reads, writes or runs anything outside its worktree. Cycle-1 F3 named this exact harm: an allowed tool handed a path to another project. The precondition is the same as cycle-1 F1, which was IMPORTANT: a symlink committed in a listed project. The accepted risk (Decisions 2026-10-07) covers test code the model wrote. It does not cover the server pointing a tool at outside code or files through a path taken from model text.

Suggested correction:
In `runCommandAction`, keep `checkCommand` as it is (it is pure). Then also pass each argument word after the matched prefix through `resolveInside(worktree, candidate)`, and refuse with a reason when any candidate is outside. The candidates are the word itself, the value after `=`, and the value glued to a short flag: the same ones `reachesOutside` builds, so export that candidate list. Non-path words such as `-t name` resolve inside and are unaffected. Do the same for the planner's `unit_test_command` wherever it is checked (`runCheckAction` for `unit`, `runTaskChecks`, taskFailFirst). Add a unit test with a worktree `link -> ../outside` and `bun test ./link/a.test.ts` (refused, nothing run), and an API case like the new outside-path case in jobsAllowList.test.ts.
