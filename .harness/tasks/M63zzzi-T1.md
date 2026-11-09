TASK M63zzzi-T1 — shared plan accept step (planAccept.ts) used by both jobs.ts plan-accept paths

Tier: Mid (sonnet). Routing record: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "behaviour-preserving extraction from jobs.ts across two call sites; event order must be kept exactly".

Goal:
Extract the plan-accept logic that today is duplicated inline in server/src/jobs/jobs.ts (planTasks, around lines 2819-2862, and splitTask, around lines 3174-3214) into ONE pure, exported function in a new file server/src/jobs/planAccept.ts, and make both jobs.ts paths call it. Project files reach it only through an injected view, so a later task can run it against a saved file listing with no real worktree. Behaviour, job records, model_calls and events must stay exactly as today.

Relevant Requirements:
FR179 (2) in .harness/requirements.md lines 2896-2916 ("feeds each reply through the same code the plan-accept paths in server/src/jobs/jobs.ts use: parse, every server fill/normalise step, then validatePlan"). Milestone M63zzzi Outcome item (a) in .harness/milestones.md (section starting "## M63zzzi"), which is the design to follow.

Design (follow it; names may differ only if you have a concrete reason, which you report):
- `export interface PlanFilesView { root: string; exists(path: string): boolean; readText(path: string): string | undefined }` and `export function diskFilesView(root: string): PlanFilesView` (existsSync(join(root,p)) / readFileSync utf8, undefined when missing).
- `export function acceptPlanReply(content: string, ctx: PlanAcceptContext): PlanAcceptResult`, where ctx carries: mode "plan" | "split"; redGreen: boolean (job.task_rule === "red_green"); runner (unitRules.runner, for fillRedGreenReply); approvedScenarioNames; approvedScenarios (ProposedScenario[], job.approved_scenarios?.proposal.scenarios ?? [], used by placement); checkUnitCommand (injected; jobs.ts passes unitRules.check); trackedFiles?: ReadonlySet<string> (plan path passes none, split path passes its ls-tree set); files: PlanFilesView; parentTaskFiles (split mode only: the failing task's files).
- In today's order: (red/green only) fillRedGreenReply(content, { worktreePath: files.root, runner }); validatePlan(reply, { approvedScenarioNames, worktreePath: files.root, checkUnitCommand, trackedFiles, redGreen when red/green }); in split mode the split-only checks with the exact same reason strings ("The split has N task; it needs 2 or more." and "Task i names the file \"f\", which is not one of the failing task's files."); on accept gateSharedScenariosLate, placeScenariosWhereTheirFilesAre, setPlaceholderTestFiles, addTsconfigForTsx.
- Returns `{ ok: true, tasks, acceptedCount, events: {kind, detail}[] }` or `{ ok: false, reasons }`. events are, in today's order: plan_test_file_added (only if fills), plan_normalised (gate moves, using the same movedDetail text), plan_normalised (placement moves, scenarioMovedDetail) / plan_files_added (filesAddedDetail), plan_test_file_set, plan_tsconfig_added. plan_accepted is NOT in events: the plan-path caller pushes `plan_accepted` with detail `${acceptedCount} task(s)` first, then the returned events, all with the same `at`. The split caller pushes the returned events (no plan_accepted). For the plan path, job.plan = { at, tasks } with the final tasks.
- Exceptions from parse/validation behave as today: the try/catch around chatLogged in jobs.ts stays; a throw inside acceptPlanReply must still end as outcome "error" with the same "The model call failed: ..." reason as today (keep acceptPlanReply inside that try).
- placeScenariosWhereTheirFilesAre (server/src/jobs/taskPlanScenarioFiles.ts) and addTsconfigForTsx (server/src/jobs/taskPlanPlaceholder.ts) each get an OPTIONAL extra argument (exists / readText function, or a PlanFilesView) defaulting to today's disk read, so their existing direct callers and tests are unchanged. acceptPlanReply passes ctx.files through. Note validatePlan's existsSync is only reached when trackedFiles is absent; do not change validatePlan.
- The now-unused jobs.ts helpers placeScenariosByFiles / fixPlaceholderAndTsconfig / movedDetail may move into planAccept.ts or be removed if nothing else uses them (grep first).

Acceptance Criteria:
- New server/src/jobs/planAccept.ts exports acceptPlanReply and the files view; both planTasks and splitTask in jobs.ts call acceptPlanReply (no second copy of the fill/validate/gate/place/placeholder sequence remains in jobs.ts).
- New server/src/jobs/planAccept.test.ts (written first, red then green) covers: plan mode accept and reject on a real temp directory via diskFilesView; split mode accept, and split rejects for <2 tasks and for a file outside the parent task; the same reply on a listed in-memory view (exists = membership of a Set, readText = () => undefined, root a fake path like /plan-replay/project, trackedFiles = the same Set) gives the same verdict with no disk access; the events list order for a red/green reply that needs a test-file fill.
- Existing tests unchanged and passing (no existing test file edited at all): groups 1 (minus planReplay.test.ts, which does not exist yet), 2 and 3 below, plus typecheck.
- prompts, validatePlan and its reasons, schemas, allow-list, MAX_PLAN_ATTEMPTS and every fill / normaliser's behaviour unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (imports at lines ~45-52; helpers at ~71-87; unitCommandRules ~2757; planTasks accept ~2805-2875; splitTask accept ~3165-3215)
- server/src/jobs/taskPlan.ts (validatePlan at ~118; trackedFiles option ~129/195)
- server/src/jobs/taskPlanFillTestFile.ts (fillRedGreenReply ~111, testFileAddedDetail ~124)
- server/src/jobs/taskPlanScenarioFiles.ts (existsSync at ~30)
- server/src/jobs/taskPlanPlaceholder.ts (existsSync/readFileSync at ~53-56)
- Existing tests of these: server/src/jobs/taskPlan*.test.ts, server/src/http/jobsPlan*.test.ts, server/src/http/jobsSplit*.test.ts

Files Allowed To Change:
- server/src/jobs/planAccept.ts (new)
- server/src/jobs/planAccept.test.ts (new)
- server/src/jobs/jobs.ts
- server/src/jobs/taskPlanScenarioFiles.ts (optional argument only)
- server/src/jobs/taskPlanPlaceholder.ts (optional argument only)

Constraints:
- Follow existing repository patterns (bun:test, TypeScript, the comment style "/** FR179: ... */").
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests; do not edit any existing test file.
- Never git stash, reset, checkout, restore or clean; never commit; never switch branch. The tree has others' uncommitted files under .harness/evidence/, reports/, research_notes/ and server/scripts/e2e-runner-package.test.ts: leave them alone.
- Never restart com.harness.server; do not contact 127.0.0.1:7789.
- Run each test group once in the foreground with a generous timeout; never background, never poll.
- Write a short log of what you ran to .harness/evidence/M63zzzi-T1-worker.log.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground):
- bun test src/jobs/planAccept.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskPlanScenarioFiles.test.ts
- bun test src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanThirdAttempt.test.ts
- bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts
- bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
