# M44a review — cycle 1

Verdict: CHANGES REQUIRED
Reviewed: `git diff 46920ed HEAD` on m44a-allow-list-containment (HEAD 0c02c29)
Validation (run by reviewer, `.harness/evidence/M44a-review.log`): server `bun test` 849 pass 0 fail (exit 0), server typecheck exit 0, mobile `bun test` 850 pass 0 fail (exit 0), mobile typecheck exit 0.
Architecture: no drift. The allow-list (`server/src/jobs/allowList.ts`) and containment sit inside C16 (`server/src/jobs/`) as D-M36-1 agreed.

## Acceptance criteria

Acceptance Criterion:
M44a-AC1 — API tests with a scripted fake Ollama: a worker request to run `git push`, `git merge`, `git rebase` onto another branch, a network command (e.g. `curl`), or any command outside the allow-list is refused with a reason and not run; an allowed command runs with the job worktree as its working directory and is killed at its time limit, which is recorded with its exit status.

Implementation Evidence:
server/src/jobs/allowList.ts `checkCommand`; server/src/jobs/workerActions.ts `runCommandAction`, `runCheckAction`, `runAllowed`; server/src/jobs/jobs.ts worker loop (records `worker_command`); taskChecks.ts / taskFailFirst.ts allow-list check on the planner's `unit_test_command`; time limit enforced by `run()` in server/src/jobs/taskChecks.ts.

Test Evidence:
server/src/http/jobsAllowList.test.ts (git push/merge/rebase, curl, `touch` refused with reason and not run; `bun probe.ts` runs with cwd = worktree, recorded exit 0; `bun probe.ts sleep` stopped at 1500 ms and recorded; planner command refused and recorded as 126); server/src/jobs/allowList.test.ts.

Result:
FAIL. The refusal half is proven. The "killed at its time limit" half holds only for a single process. The reviewer reproduced `run(["bun","run","slow"], dir, 1000)`, where the script `slow` is `sleep 20; echo done`. It returned `timedOut: true`, but only after 20021 ms. The starter kit's own commands use `bun run …`, so the time limit does not hold for them (Finding 2). The test covers only a command with no child processes. Allowed tools also accept paths outside the worktree as arguments (Finding 3).

Acceptance Criterion:
M44a-AC2 — API tests: no job action writes outside its worktree (a read or edit of a path outside it, including through `..` or a symlink, is refused).

Implementation Evidence:
server/src/jobs/workerActions.ts `resolveInside` / `realTarget`; used by `applyEdit` (workerTurn.ts), `readRange`, `searchFiles`.

Test Evidence:
server/src/http/jobsContainment.test.ts (`..`, symlinked file, symlinked folder, new file under a symlinked folder: all refused, nothing outside touched); `resolveInside containment (M44a-AC2)` block in server/src/jobs/workerActions.test.ts.

Result:
FAIL. The reviewer wrote a file outside the worktree through `resolveInside`, using a dangling symlink reached through a directory symlink (Finding 1). The allow-listed command action can also write outside the worktree when given an outside path argument (Finding 3).

Acceptance Criterion:
M44a-AC3 — All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

Implementation Evidence:
The whole change set at 0c02c29.

Test Evidence:
Reviewer run, `.harness/evidence/M44a-review.log`: server 849 pass 0 fail, tsc exit 0; mobile 850 pass 0 fail, tsc exit 0.

Result:
PASS

## Findings

### Finding 1

Severity:
IMPORTANT

Problem:
`realTarget` follows a dangling symlink by resolving the link's text against `dirname(p)`. It does this lexically. That parent can itself pass through a directory symlink. A relative link text (`../..`) is then resolved against the wrong folder, so the check accepts a path whose real target is outside the worktree. `applyEdit` then calls `writeFileSync`, which follows the dangling link and creates the outside file.

Evidence:
server/src/jobs/workerActions.ts, `realTarget`: `return realTarget(resolve(dirname(p), readlinkSync(p)), hops + 1);`. Reproduced with a worktree containing `a/b/c -> ../..` and `l -> ../../evil.txt`. `resolveInside(wt, "l")` is refused, but `resolveInside(wt, "a/b/c/l")` returns `{ full }`. `writeFileSync(full, "PWNED")` then created `<worktree>/../../evil.txt`.

Why it matters:
M44a-AC2 and FR70 say no job action writes outside the worktree, including through a symlink. Task T2's commit says it closed the dangling-symlink case. It does not close it when the link is reached through a directory symlink. It needs only symlinks committed in a listed project, and a planner can list such a path as a task file.

Suggested correction:
Resolve the link text against the *real* parent:
`const realParent = realTarget(dirname(p), hops); if (realParent === null) return null; return realTarget(resolve(realParent, readlinkSync(p)), hops + 1);`
Add a unit test for this exact shape (`a/b/c -> ../..` plus `l -> ../../x`; path `a/b/c/l`) in server/src/jobs/workerActions.test.ts.

### Finding 2

Severity:
IMPORTANT

Problem:
The time limit does not stop a command whose child processes outlive the killed process. On timeout, `run()` sends SIGTERM to the direct child only. It then still waits for stdout and stderr to reach end-of-file and for the process to exit. A grandchild keeps the pipe open, so the call returns only when the grandchild finishes. Under `bun run <script>`, the shell or test runner is such a grandchild.

Evidence:
server/src/jobs/taskChecks.ts `run()`: the timer calls `proc.kill()`, then the code awaits `Promise.all` over two `new Response(...).text()` reads and `proc.exited`. `runAllowed` in server/src/jobs/workerActions.ts uses it. Reproduction: `run(["bun","run","slow"], dir, 1000)` with `"slow": "sleep 20; echo done"` returned `{code:143, timedOut:true}` after 20021 ms. The starter kit's commands are `bun run typecheck`, `bun run lint` and `bun run scenarios` (server/src/jobs/createProject.ts `TYPESCRIPT_COMMANDS`). The API test's slow command (`bun probe.ts sleep`) is a single process, so it cannot catch this.

Why it matters:
M44a-AC1 and FR70 require each allowed command to be killed at its time limit. A hanging test reached through the project's own `bun run` commands holds the worker turn, and so the job and the queue, far past the limit.

Suggested correction:
On timeout, kill the whole process tree: spawn the command in its own process group and signal the negative pid, or kill the descendants. Also stop waiting for the pipes: race the reads against a short grace period after the kill, then cancel the readers. Add a test where a `bun run` script's child sleeps past the limit, and assert that the call returns close to the limit.

### Finding 3

Severity:
IMPORTANT

Problem:
`checkCommand` accepts any words after an allowed prefix, including absolute paths and paths with `..`. That lets an allowed tool reach outside the worktree directly. `checkCommand` returns `{ok:true}` for `bunx biome format --write <absolute path outside>`, which rewrites a file outside. It also returns `{ok:true}` for `bun test /Users/ryankenny/Projects/AllianceApp`, which runs another project's tests. The same applies to `ruff format ../../x` and `ruff check --fix …`.

Evidence:
server/src/jobs/allowList.ts `checkCommand` / `startsWith` (prefix match; words after the prefix are never examined). server/src/jobs/workerActions.ts `runCommandAction` runs whatever passes. The reviewer called `checkCommand` directly on both commands above and both returned `{"ok":true}`. No test covers an outside path argument.

Why it matters:
FR63 says jobs never read, write or run anything outside the job worktree. FR70 says the job never writes outside its worktree. The accepted risk (Decisions 2026-10-07) covers test code the model wrote, run by an allowed tool. It does not cover the server handing a formatter or test runner an outside path straight from the model's text.

Suggested correction:
For worker-text commands in `runCommandAction`, refuse any word after the matched prefix that is an absolute path, starts with `~`, or contains a `..` segment (also inside `--flag=value`). Alternatively, pass path-like words through `resolveInside`. Add allow-list unit tests and one API case showing the refusal with its reason.

### Finding 4

Severity:
OPTIONAL

Problem:
The "first word is a path" refusal runs before the project's own FR63 prefixes. As a result, an owner command such as `./scripts/lint.sh` is refused for a named check action (`{"action":"check","check":"lint"}`), even though the server took that command from the owner's config rather than from model text. FR70 lists the project's FR63 commands as allowed. This is already recorded as a milestone follow-up, and no current config is affected.

Evidence:
server/src/jobs/allowList.ts `checkCommand` (path rule before `projectPrefixes`); server/src/jobs/workerActions.ts `runCheckAction` calls `checkCommand` on the owner's lint, typecheck and scenarios commands.

Why it matters:
A valid FR63 project with a script-path command could not have its checks run by the worker.

Suggested correction:
In `runCheckAction`, check the allow-list only for `unit` (the planner's command), the same way `runTaskChecks` does. Or match the exact project prefixes before applying the path rule.

### Finding 5

Severity:
OPTIONAL

Problem:
jobsContainment.test.ts has unused variables copied from jobsWorkerEdits.test.ts. This is noted in the follow-ups.

Evidence:
server/src/http/jobsContainment.test.ts (the header helpers).

Why it matters:
Noise in a security test file.

Suggested correction:
Remove them.
