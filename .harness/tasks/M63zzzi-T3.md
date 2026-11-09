TASK M63zzzi-T3 — plan replay (planReplay.ts), replay test with score and no-worse gate, baseline accepted.json

Tier: Mid (sonnet). Routing record: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new pure module over an existing accept function; gate semantics stated; verified by test and score".

Goal:
Replay every committed plan reply fixture through the server's real accept step (acceptPlanReply) with no model, network or real worktree, print a score, and fail when a reply on the committed accepted list is now rejected. Write the baseline accepted list.

Relevant Requirements:
FR179 (2), (3), (5) and AC178 (b), (c), (e): .harness/requirements.md lines 2896-2916 and 4384-4391. Milestone M63zzzi Outcome items (c) and (d) and the paragraph "Missing context, as each fixture names it" in .harness/milestones.md (section "## M63zzzi").

Existing pieces (already committed, do not change them):
- server/src/jobs/planAccept.ts: `acceptPlanReply(content, ctx: PlanAcceptContext)`; ctx = { mode: "plan" | "split", redGreen, runner, approvedScenarioNames, approvedScenarios, checkUnitCommand, trackedFiles?, files: PlanFilesView {root, exists, readText}, parentTaskFiles? }. Returns ok + tasks + events, or ok false + reasons.
- server/fixtures/plan-replies/replies/*.json (51 fixtures) written by server/scripts/plan-replay-collect.ts. Fields: id, run_id, job_id, step ("plan" | "split"), at, outcome, detail?, reply, context { task_rule, language ("typescript" | "python" | null), allowed_unit_commands, approved_scenarios, approved_scenario_names, files (string[] | null), parent_task? (split: has files, scenarios, ...) }, missing (string[]). Read plan-replay-collect.ts for the exact type and reuse/export its type rather than redefining it if practical (importing a type from scripts/ into src/ is acceptable only if typecheck passes; otherwise define the fixture type in planReplay.ts and have nothing else depend on it).
- server/src/jobs/allowList.ts: `checkCommand(argv, commands, language)` and `allowedUnitTestCommands(commands, language)`; server/src/jobs/createProject.ts: TYPESCRIPT_COMMANDS, PYTHON_COMMANDS. In jobs.ts the runner is `allowedUnitTestCommands(commands, language)[0]` (jobs.ts unitCommandRules ~line 2736).

Specification:
- New server/src/jobs/planReplay.ts (pure; no disk access other than an exported loader `loadPlanReplyFixtures(dir)` that reads the replies/*.json files sorted by id, and `loadAcceptedIds(path)`):
  - `contextFor(fixture)`: returns either { incomplete: string[] } or a PlanAcceptContext. Incomplete when `missing` contains anything other than "tsconfig.json content" (that part is verdict-neutral), or files is null, or language is null, or the command set built from language (TYPESCRIPT_COMMANDS / PYTHON_COMMANDS) has allowedUnitTestCommands not equal to the fixture's allowed_unit_commands (then the part is "project commands"). Otherwise: mode = step; redGreen = task_rule === "red_green"; runner = allowedUnitTestCommands(...)[0]; approvedScenarioNames = context.approved_scenario_names; approvedScenarios = context.approved_scenarios; checkUnitCommand = argv => checkCommand(argv, commands, language); files view = { root: "/plan-replay/project", exists: p => set.has(p) (normalise a leading "./"), readText: () => undefined }; trackedFiles = the same set; parentTaskFiles = parent_task.files for a split.
  - `replayAll(fixtures, accept = acceptPlanReply)` → per fixture { id, verdict: "accepted" | "rejected" | "context incomplete", reason? (first rejection reason), missing? }. A throw from accept counts as rejected with reason "The model call failed: <message>".
  - `scoreLine(results)` → exactly `accepted N of M, K context incomplete` (M = all fixtures).
  - `gateLost(results, acceptedIds)` → sorted ids in acceptedIds whose verdict is not "accepted" (an id in the list with no fixture also counts as lost).
- server/fixtures/plan-replies/accepted.json: a sorted JSON array of the ids replayAll accepts today with the real acceptPlanReply (pretty-printed, trailing newline). Generate it from the code (e.g. a small one-off bun -e command or an exported helper), not by hand.
- New server/src/jobs/planReplay.test.ts (red then green):
  - the real replay over the committed fixtures: prints (console.log) the score line and one line per rejected reply "<id>: <first reason>"; asserts M equals the number of fixture files and gateLost(results, accepted.json) is empty. Must run in seconds.
  - a test-only broken accept function (wrap acceptPlanReply and, e.g., drop every task's scenarios or always reject) makes at least one listed id appear in gateLost;
  - a reply newly accepted that is not on the list does not appear in gateLost (e.g. an accept that accepts everything, against the real list: gateLost empty);
  - contextFor: a fixture missing "files committed by earlier tasks" is context incomplete; a fixture missing only "tsconfig.json content" is not; mismatching allowed_unit_commands gives "project commands".
  - no model, network, or real worktree: the test touches only the fixture dir (reading).
- Report the baseline score and counts by step (plan accepted / rejected / incomplete; split likewise) and the distinct first rejection reasons with counts. Expected incomplete K = 6 (the 6 splits after a commit); M = 51. N is whatever today's code gives — do not tune anything to raise it.

Acceptance Criteria:
- planReplay.test.ts passes, runs in seconds, prints the score line and the rejected lines.
- accepted.json exists, sorted, equals the ids accepted by the real replay.
- Broken accept → listed reply lost; newly accepted reply → not lost.
- No change to planAccept.ts, jobs.ts, validatePlan, fills, normalisers, prompts or any existing test.

Relevant Files:
- server/src/jobs/planAccept.ts, server/src/jobs/planAccept.test.ts (style)
- server/scripts/plan-replay-collect.ts (fixture type)
- server/src/jobs/allowList.ts, server/src/jobs/createProject.ts
- server/fixtures/plan-replies/replies/

Files Allowed To Change:
- server/src/jobs/planReplay.ts (new)
- server/src/jobs/planReplay.test.ts (new)
- server/fixtures/plan-replies/accepted.json (new)

Constraints:
- Follow existing patterns (bun:test, TypeScript, "/** FR179: ... */" comments). No new dependencies.
- Do not change unrelated behaviour; do not edit any existing file; do not weaken tests.
- Never git stash, reset, checkout, restore or clean; never commit; never switch branch. Leave others' uncommitted files (.harness/evidence/, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) alone.
- Do not contact 127.0.0.1:7789. Run tests once in the foreground; never background, never poll.
- Write a short log including the printed score and rejected lines to .harness/evidence/M63zzzi-T3-worker.log.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server):
- bun test src/jobs/planReplay.test.ts src/jobs/planAccept.test.ts
- bun run typecheck

Return:
- Summary (include the baseline score line, per-step counts, and reason counts)
- Files changed
- Tests run
- Test result
- Unresolved issues
