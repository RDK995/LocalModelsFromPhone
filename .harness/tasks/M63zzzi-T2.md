TASK M63zzzi-T2 — plan reply fixture collector, CLI, fake-run-folder test, and the first committed fixture set

Tier: Mid (sonnet). Routing record: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new parser of saved job records and prompt text; ordinary implementation, verified by fixture counts".

Goal:
A pure collector that reads saved fix-loop run folders and writes one JSON fixture per saved `plan` / `split` model call, with the context the server's plan-accept step needs, or the named missing part. Run it once over the real run folders and commit the resulting fixture set.

Relevant Requirements:
FR179 (1) and AC178 (a), .harness/requirements.md lines 2896-2916 and 4384-4391. Milestone M63zzzi Outcome in .harness/milestones.md (section "## M63zzzi"): read the "Saved replies (investigated at planning ...)" paragraph items (i)-(v), "Missing context, as each fixture names it", and item (b) — they are the specification.

Inputs (read-only): run folders /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-*/ (32 of them; many are untracked files in git — only read them, never modify, add or move anything there). Each has jobs/<jobId>.json job records. A job record has task_rule, approved_scenarios.proposal.scenarios (name, label, given, when, then), events (look for kind "task_committed"), task_splits, and model_calls; each model call has at, step ("plan" or "split"), outcome ("ok" | "invalid" | "error"), detail, reply, request { messages: [{role, content}], format, ... }.

Specification:
- `export function collectPlanReplies(runFolder: string): PlanReplyFixture[]` in new server/scripts/plan-replay-collect.ts (pure except reading the folder), plus a CLI: `bun run scripts/plan-replay-collect.ts --evidence <dir> --out <dir>` that scans every run folder directly under <dir> (folder name = run id) and writes <out>/replies/<id>.json, one per fixture, pretty-printed JSON with a trailing newline, keys in a stable order. Idempotent: an existing fixture file with the same id is left untouched; the CLI prints how many it wrote and how many already existed. Export a function for "add the replies of one run folder to an out dir" (e.g. addRunReplies(runFolder, outDir): { added: string[]; existing: string[] }) — a later task's e2e driver hook will call it.
- Fixture id: `<runId>__<first 8 chars of jobId>__<step>-<n>`, n = 1-based order of that step's calls within the job's model_calls.
- Fixture fields: id, run_id, job_id, step, at, outcome, detail (if any), reply (the saved reply text, unchanged), context { task_rule, language, allowed_unit_commands (string[]), approved_scenarios (the job's proposal scenarios), approved_scenario_names, files (string[] or null), parent_task (split only, else omitted) }, missing (string[]).
  - allowed_unit_commands: parsed from the saved system message sentence "... allowed commands (a test file or flags may follow): bun test, bun run test." (split on ", ", strip the final "."). If not found: [] and missing gets "project commands".
  - language: "typescript" when the file list contains package.json or tsconfig.json (or any .ts/.tsx), "python" when it contains pyproject.toml / requirements.txt / any .py, else null and missing gets "language".
  - plan call: approved_scenario_names = the proposal scenarios' names (if the saved user message has an "Every approved scenario, with its label:" list, cross-check; on mismatch prefer the saved list and add nothing to missing, but note it in the CLI output). files = the lines of the saved user message's "The files in the project:" block (find how jobs.ts planTasks builds that block, server/src/jobs/jobs.ts, and parse exactly that format). If that block is absent or says "(the file list is not available)", files = null and missing gets "project files".
  - split call: parent_task = the JSON after "The task that keeps failing:" in the saved user message (see how jobs.ts splitTask builds that message to parse it exactly); approved_scenario_names = parent_task.scenarios. files = the same job's first plan-call listing ONLY when no "task_committed" event in the job's events has `at` earlier than the split call's `at`; otherwise files = null and missing gets "files committed by earlier tasks".
  - Every fixture's missing also contains "tsconfig.json content" (verdict-neutral; the replay will not treat it as incomplete).
- Expected on the real folders (from planning; record what you actually get): 51 fixtures, 36 plan + 15 split; exactly 6 splits name "files committed by earlier tasks" (runs w2iwb1 job 92eec110 x2, eejxrr job 20ac251e x2, webw58 job 38c43666 x2). If your counts differ, find out why and report it; do not force the numbers.

Acceptance Criteria:
- New server/scripts/plan-replay-collect.test.ts (written first, red then green) builds a fake run folder in a temp dir (one job with one plan call, one split call before any task_committed, one split call after a task_committed event, and a non-plan model call that must be ignored) and checks ids, fields, files, parent_task, missing parts, and that addRunReplies is idempotent (second run adds nothing, existing files byte-unchanged).
- The CLI run over /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e with --out /Users/ryankenny/Projects/CodingHarnessv2/server/fixtures/plan-replies writes the fixture set to server/fixtures/plan-replies/replies/; report total, plan, split, and the ids that name "files committed by earlier tasks".
- No change to anything under .harness/evidence/ and no other production code changed.

Relevant Files:
- server/src/jobs/jobs.ts (planTasks prompt "The files in the project:" and MAX_PLAN_FILES_LISTED; splitTask prompt "The task that keeps failing:"; the system prompt's allowed-commands sentence via unitCommandRules ~line 2757)
- server/scripts/ (existing scripts and their *.test.ts for style, e.g. e2e-driver.ts / e2e-driver.test.ts)

Files Allowed To Change:
- server/scripts/plan-replay-collect.ts (new)
- server/scripts/plan-replay-collect.test.ts (new)
- server/fixtures/plan-replies/replies/*.json (new, generated by the CLI)

Constraints:
- Follow existing repository patterns (bun:test, TypeScript). No new dependencies.
- Do not change unrelated behaviour; do not edit any existing file.
- Never copy tokens or secrets into fixtures (the saved requests hold prompts only; if you see anything that looks like a token or auth header, stop and report instead of writing it).
- Never git stash, reset, checkout, restore or clean; never commit; never switch branch. Leave others' uncommitted files (.harness/evidence/, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) alone.
- Do not contact 127.0.0.1:7789; do not start the e2e driver.
- Run tests once in the foreground; never background, never poll.
- Make sure server typecheck covers scripts/ (check server/tsconfig.json include) and passes.
- Write a short log of what you ran to .harness/evidence/M63zzzi-T2-worker.log.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server):
- bun test scripts/plan-replay-collect.test.ts
- bun run typecheck

Return:
- Summary (include the fixture counts and the 6 ids)
- Files changed
- Tests run
- Test result
- Unresolved issues
