TASK — M51zp T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "shell script change plus a fixture test that needs an offline-installable dependency; ordinary implementation, test oracle clear".

Goal:
server/scripts/m51-branch-checks.sh installs the project's dependencies inside its scratch clone before re-running a TypeScript job's final checks, so `bun run scenarios` (which runs cucumber-js from node_modules) can succeed there. The project repository still gets only git reads.

Background (why):
In live run M51zn try 1, job 02 (project m51-ts) reached ready_for_sign_off. The script cloned the job branch into a scratch dir under $TMPDIR and re-ran the recorded final checks. `bun test` exited 0 but `bun run scenarios` exited 1 with `error: Script not found "cucumber-js"` because the clone has no node_modules (node_modules is git-ignored). See .harness/evidence/M51zn/branch-checks.log. The server itself prepares a job worktree with `bun install --frozen-lockfile` for TypeScript and `uv sync --frozen` for Python (server/src/jobs/worktree.ts line 36) — mirror the TypeScript half of that.

Relevant Requirements:
- M51zp (.harness/milestones.md, section "## M51zp"); traces to AC56, AC52 in .harness/requirements.md.

Acceptance Criteria:
- M51zp-AC1: In server/scripts/m51-branch-checks.test.ts, running the script on a results.json for a ready_for_sign_off TypeScript job whose final_scenarios command needs an installed package (as `bun run scenarios` needs cucumber-js) prints `CHECK <job> final_scenarios exit 0` and no CHECK-FAIL; the test fails on the script as it was at a87037c (the script is unchanged between a87037c and this task's start, so "fails on the current script before your change" is the Red step).
- M51zp-AC2: The existing m51-branch-checks tests still pass with none removed or weakened: the project repository gets only git reads and its tree is identical before and after, the scratch directory is removed also when a check fails, a failing check still prints CHECK-FAIL, and Python jobs re-run as before.

Required behaviour (decided; implement exactly this):
1. In rerun_checks, after the successful `git clone` and before the check loop: if the clone has a `package.json` at its root, run `bun install --frozen-lockfile` with cwd = the clone, no shell, stdin from /dev/null, output captured to a file in $SCRATCH. Print `INSTALL <job> exit <status>: bun install --frozen-lockfile`; when status is non-zero also print `CHECK-FAIL <job> install exit <status>: bun install --frozen-lockfile`; then print the captured output indented with `    | ` (same style as checks). Then continue to run the final checks as today (they report their own results).
2. A clone with no package.json (Python projects) gets no install step and no INSTALL line — Python re-runs exactly as before.
3. Install happens only inside the scratch clone. Never run anything with cwd in the project repository; never write to it. The scratch dir is still removed afterwards, also on failure (existing trap/cleanup).
4. Update the script's header comment ("Final check re-run" paragraph) to describe the install step.

Test to add (Red first, in server/scripts/m51-branch-checks.test.ts, following the file's existing fixture patterns):
- Build a TypeScript fixture project repo (git) whose package.json has a `scenarios` script that runs a binary provided ONLY by an installed dependency, and the dependency must be installable OFFLINE (no network): e.g. a local `file:` dependency or a bun workspace package inside the repo that declares a `bin`. Commit package.json and bun.lock (generate bun.lock by running `bun install` in the fixture before committing); node_modules must be git-ignored and NOT committed, so a fresh clone lacks it — exactly like m51-ts.
- Record final_unit and final_scenarios checks in the job record, with final_scenarios command `bun run scenarios`, job ready_for_sign_off on a job branch.
- Assert stdout contains `CHECK <job> final_scenarios exit 0: bun run scenarios` and does not contain `CHECK-FAIL`. Also assert the project tree is unchanged (PROJECT TREES IDENTICAL) and that node_modules was not created in the project repo by the script if the fixture repo did not have one... (if your fixture repo has node_modules from generating the lockfile, that is fine; just assert the tree status line is identical).
- Confirm the new test FAILS before your script change (record the failing output in your return), then passes after.
- Name the test with the prefix "M51zp-AC1:".

Relevant Files:
- server/scripts/m51-branch-checks.sh (265 lines; rerun_checks function near line 100)
- server/scripts/m51-branch-checks.test.ts (502 lines; existing fixtures and helpers)
- server/src/jobs/worktree.ts (line 36, reference only)
- .harness/evidence/M51zn/branch-checks.log (reference only)

Files Allowed To Change:
- server/scripts/m51-branch-checks.sh
- server/scripts/m51-branch-checks.test.ts

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies unless required (no new package in server/package.json).
- Do not weaken, remove, or skip any existing test.
- Offline only: no network access in the test; no `curl` (hook rejects curl without --max-time anyway).
- Do NOT touch ~/Projects/ken-code (m51-ts / m51-py), the live server, or any job branch. Do not restart anything.
- Never run the full server suite; never run tests in the background.
- Shell hook rejects any command text containing the word "while" (even inside a heredoc) and a standalone `sleep`. The script already contains `while` loops — edit it with the Edit tool, not via shell commands whose text contains that word.
- No git stash, no commits (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (including the Red failing output of the new test before the change)
- Unresolved issues
