TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "read-only evidence collection: git diff greps and stated test commands, results written to one evidence file".

Goal:
Collect and write down the evidence for M63zzzzb-AC6 (AC196 (e), FR197 (5)). No production or test code changes. Write the results to one new file,
/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzb/T6-checks.md, with one section per check below, each giving the exact command run, its exit status, and the relevant output (counts verbatim).

Baseline commit: 62f134af5495188ec767d1ea3adf0a90621950b3. Milestone diff = `git diff 62f134af HEAD`.

Checks (do each, record each):
1. Existing test files: list every `*.test.ts` file in `git diff --name-status 62f134af HEAD -- server` with its status (A = new, M = modified, D = deleted). For every file that is NOT status A, show every removed (`-`) diff line containing `expect(`; there must be none. Also run `git diff 62f134af HEAD -- server | grep -E '^-.*expect\('` and record its output (expected: empty). Record the verdict: "no changed or removed expect line in an existing test file" or list the offending lines.
2. Made-up model answer edits: list any changed file under the diff that holds made-up (fake/scripted) model answers used by tests (e.g. files under server/fixtures/, fake model response files, or test files whose diff modifies an existing scripted model reply). For each, say whether the change is an append of new fixtures or an edit of an existing answer. server/fixtures/red-tests/labels.json is expected (append only, 5 new good labels) — confirm with `git diff 62f134af HEAD -- server/fixtures` that it has no removed lines. If none edited, write "none edited".
3. Prompts and schemas unchanged: locate the prompt and schema sources in server/ (e.g. `grep -rlE 'prompt|Prompt|schema|Schema' server/src --include=*.ts -l` filtered to files that define prompt text or JSON schemas; also any server/prompts or *.schema.json if present). Run `git diff --stat 62f134af HEAD -- <those paths>` and record that it is empty, OR, if any changed file in the milestone diff contains prompt text or a schema, show the hunks. The 12 changed non-.harness files are: server/fixtures/red-tests/labels.json, server/scripts/e2e-runner-warnings.test.ts, server/scripts/e2e-runner.ts, server/src/http/jobRoutes.ts, server/src/http/jobsRedOutOfTaskWarning.test.ts, server/src/jobs/jobs.ts, server/src/jobs/redContent.ts, server/src/jobs/redOutOfTaskCertain.test.ts, server/src/jobs/redReplay.ts, server/src/jobs/redReplayCertain.test.ts, server/src/jobs/redTestShape.ts, server/src/jobs/taskRedGreen.ts — for each say whether its diff touches prompt text sent to a model or a schema (read the diff hunks).
4. Plan replay keeps every accepted id: run `cd server && bun test src/jobs/planReplay.test.ts` (record pass/fail counts). Also find how planReplay is scored (server/src/jobs/planReplay.ts and any script under server/scripts/ that prints a plan replay score); if there is a script that prints the accepted ids or a score line, run it once in the foreground and record the line verbatim. Confirm `git diff 62f134af HEAD -- server/src/jobs/planReplay.ts server/fixtures` changes no plan fixture.
5. Focused test groups and typecheck, each run once in the foreground from /Users/ryankenny/Projects/CodingHarnessv2/server, recording pass/fail/expect counts and exit status verbatim:
   - group 1: `bun test src/jobs/redTestShape.test.ts src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/projectPath.test.ts src/jobs/redOutOfTaskCertain.test.ts`
   - group 2: `bun test src/http/jobsRedTestShape.test.ts src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedOutOfTaskWarning.test.ts`
   - group 3: `bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts src/jobs/redReplayCertain.test.ts`
   - group 4: `bun test scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-warnings.test.ts`
   - `bun run typecheck`
   If any group fails, record the failing test names and output; do not fix anything.

Acceptance Criteria:
- .harness/evidence/M63zzzzb/T6-checks.md exists with sections 1-5, each with command, exit status, and verbatim counts/output.
- No file other than that evidence file is created or changed.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md M63zzzzb-AC6 (search "M63zzzzb-AC6").

Files Allowed To Change:
- .harness/evidence/M63zzzzb/T6-checks.md (new)

Constraints:
- Read-only on the repository otherwise. No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean).
- Leave other uncommitted files alone (.harness/evidence/e2e/driver/*, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts, reports/* are not yours).
- Do not contact 127.0.0.1:7789. Do not start servers or the e2e driver. Run every command in the foreground only, never backgrounded, no polling loops.
- Never copy tokens into any file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (with the per-group counts)
- Unresolved issues
