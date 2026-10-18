TASK  M51zg-T1 — the branch-check script re-runs each ready_for_sign_off job's recorded final checks in a scratch clone at the job branch and prints every command's exit status

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "bash change to evidence tooling (clone/checkout/run/cleanup inside a stdin-fed while-read loop) plus fixture-repo tests through the script's own command line; bounded to one script and its test, but stdin, quoting and cleanup pitfalls make it more than mechanical".

Goal:
1. server/scripts/m51-branch-checks.sh (112 lines). Today it scans branches, and at l.108 prints `ready_for_sign_off jobs: N (check re-runs not implemented)`. Change it so that, inside the per-job loop, for each job whose `final_state` is `ready_for_sign_off` and whose branch exists in the project repo:
   a. Read the job's recorded final check commands from its record `$RECORDS/<job>.json` (already used by `lock_info`): the record's `checks` array holds objects `{ "task": null, "check": "final_unit" | "final_scenarios", "command": "<words joined by spaces>", "exit_status": N, ... }` (real example: .harness/evidence/M51/run7/records/05-py-greet-shout.json, last two entries: `final_unit` `uv run pytest`, `final_scenarios` `uv run behave`). Use the LAST `final_unit` entry and the LAST `final_scenarios` entry, in that order. If the record is missing or has neither, print `NO FINAL CHECKS <job>` and do not clone.
   b. Make a scratch directory OUTSIDE the project (`mktemp -d`, under `$TMPDIR`/`/tmp`), `git clone -q` the project repo into it and check out the job branch there (e.g. `git clone -q --branch "$branch" "$repo" "$tmp/clone"`). Never run checkout, worktree add, reset or any write command against the project repo itself.
   c. In the clone, run each command, split into words exactly as the server does (server/src/jobs/taskChecks.ts l.234-235 `words(input.commands.unit)` — plain whitespace split, no shell), with stdin from /dev/null (the loop reads its rows from stdin via `<<<`, so a command that reads stdin would swallow the remaining jobs). Print one line per command: `CHECK <job> <check> exit <status>: <command>`. When a command exits non-zero (or cannot be started), also print `CHECK-FAIL <job> <check> exit <status>: <command>`. Command output may be printed indented under the CHECK line or discarded; keep it out of lines starting with `CHECK`.
   d. Remove the scratch directory afterwards, including when a check fails (a trap or an explicit rm -rf of exactly that mktemp path).
   e. A job that is not ready_for_sign_off is never re-run (no CHECK lines for it).
   f. Replace the final summary line: for N>0 print `ready_for_sign_off jobs: N; final checks re-run in scratch clones` (keep the existing `NO ready_for_sign_off jobs; no checks to re-run` for N=0). The text `check re-runs not implemented` must no longer appear anywhere in the script.
   g. Update the header comment (l.1-15) to describe the re-run as built: which record entries are re-run, where (scratch clone outside the project, checked out at the job branch, removed afterwards), the CHECK / CHECK-FAIL / NO FINAL CHECKS lines, and that the project repo still gets only git reads (rev-parse, merge-base, log, rev-list, diff-tree, status, and clone-from) and no worktree is added; still no server or model call. Remove the now-false sentence "No worktrees are added: checks are re-run only for ready_for_sign_off jobs." or rewrite it truthfully.
   Everything else is unchanged: the frozen/protected classification, FROZEN-LOCK/FROZEN-CHANGE/OK lines, the BEFORE/AFTER tree status and the `PROJECT TREES IDENTICAL` comparison.
2. server/scripts/m51-branch-checks.test.ts (167 lines, bun:test, fixture repos in mkdtemp, script run via `bash SCRIPT results.json` with `KEN_CODE_PROJECTS`). ADD a new `describe("m51-branch-checks.sh final check re-runs (M51zg)")`. The existing fixture helpers may be extended (e.g. an optional final_state / record-checks parameter, or a second helper), but existing tests and their assertions must stay unchanged and passing. Suggested fixture: commit a file (e.g. `branch-only.txt`) only on the job branch, after switching the fixture repo back to `main` so the project's checked-out branch is NOT the job branch; record final checks such as `final_unit` `test -f branch-only.txt` (passes only in a clone checked out at the job branch) and `final_scenarios` `test -f missing.txt` (fails).

Relevant Requirements:
FR69 (.harness/requirements.md — search "final" / "full unit suite"): a job's final checks are the full unit suite and every scenario. The script is M51-AC3's and M51-AC4's evidence tooling (milestone M51 in .harness/milestones.md). Milestone M51zg in .harness/milestones.md (search "## M51zg").

Acceptance Criteria:
- M51zg-AC1: Running `server/scripts/m51-branch-checks.sh` (as its test does, on a fixture project repository and saved job records) for a ready_for_sign_off job re-runs that job's recorded final check commands in a scratch clone checked out at the job branch, and prints each command with its exit status; a fixture job whose check fails on its branch gets a failure line naming the command, and a job that is not ready_for_sign_off is not re-run.
- M51zg-AC2: In the same tests, after the script runs, the fixture project's branches, worktrees, HEAD and working tree are unchanged and the scratch clone is gone; the header comment describes the re-run as built and the text `check re-runs not implemented` no longer appears in the script.
- M51zg-AC3: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Tests to add (name each with its AC id, e.g. `test("M51zg-AC1: ...")`):
- AC1: ready_for_sign_off fixture job -> output has `CHECK <job> final_unit exit 0: test -f branch-only.txt` (proving the clone is at the job branch, since the project itself is on main) and `CHECK <job> final_scenarios exit <non-zero>: ...` plus a `CHECK-FAIL <job> final_scenarios ...` line naming the command; a passing command gets no CHECK-FAIL line.
- AC1: the same fixture with final_state `failed` (or another non-ready state) -> no `CHECK ` / `CHECK-FAIL` lines for it.
- AC1: ready job with no final checks in its record -> `NO FINAL CHECKS <job>`.
- AC2: capture before and after the run: `git for-each-ref refs/heads` (branch names and shas), `git worktree list --porcelain`, `git rev-parse HEAD`, `git rev-parse --abbrev-ref HEAD`, `git status --porcelain --untracked-files=all` of the fixture project -> all identical; and the scratch clone is gone (e.g. have the test set `TMPDIR` to a dedicated empty mkdtemp dir for the script and assert it is empty afterwards, or have the script print the clone path and assert it no longer exists — either is fine, but the assertion must be real).
- AC2: the script's text (read the file) does not contain `check re-runs not implemented`, and its header mentions the scratch clone re-run.

Relevant Files:
- server/scripts/m51-branch-checks.sh (the whole script)
- server/scripts/m51-branch-checks.test.ts (existing tests and fixture helpers)
- server/src/jobs/taskChecks.ts l.225-250 (how final_unit / final_scenarios commands are formed and split into words)
- .harness/evidence/M51/run7/records/05-py-greet-shout.json and .harness/evidence/M51/run7/results.json (real record/results shapes; READ ONLY)

Files Allowed To Change:
- server/scripts/m51-branch-checks.sh
- server/scripts/m51-branch-checks.test.ts (ADD tests; extend helpers without changing existing tests' behaviour or assertions)

Constraints:
- Follow the script's existing style (bash, `set -u`, python3 -I one-liners for JSON). No new dependencies.
- Do not weaken, delete or loosen any existing test or assertion. If an existing test fails, do not edit it — report it under Unresolved issues and return FAIL.
- Do not touch anything under ~/Projects/ken-code or ~/.phone-models, and do not run the script against real projects; fixtures only. No server, no Mac model, no live run.
- Do not use git stash; do not commit (the orchestrator commits). Do not change files under .harness/ except the worker log below.
- Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck && bun test

The full `bun test` takes about 16 minutes, over the 10-minute per-command limit. Run the focused file and typecheck first. Then run the full suite as FOREGROUND groups of explicit test files (enumerate with `cd server && find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.js' \) -print | sort`, split into about 7 groups of ~16 files, each `bun test <files...>` run in the foreground with a Bash timeout under 10 minutes), never in the background. Append each group's file list, output tail and exit status to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zg-T1-worker.log, and confirm the groups together cover every enumerated file exactly once.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
