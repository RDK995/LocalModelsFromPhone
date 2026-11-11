TASK M63zzzzn-T1 — files the job's request names are added to the plan (FR210 (2))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new accept step with a tokenising rule; ordinary implementation.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all).

Goal:
In plan mode, explicit file paths in the job's request text that no task lists are added to the plan by acceptPlanReply, with one
`plan_files_added` event. The request reaches acceptPlanReply as a NEW OPTIONAL field on PlanAcceptContext (name it `request?: string`).
This task does NOT touch jobs.ts (a later task passes job.request); it only adds the field, the extraction and the accept step, with unit tests.

Relevant Requirements:
- .harness/requirements.md FR210 lines 4088-4137 (item (2) and (4), test (5)(d)); AC209 lines 5846-5854. Read them verbatim.

Spec (FR210 (2), verbatim intent):
- Export a pure function (new module server/src/jobs/requestPaths.ts, e.g. `requestFilePaths(request: string): string[]`) that scans
  the request for explicit file paths: whole tokens (the FR182 (3) whole-token rule - see wholeTokenPattern/goalNamesPathAt in
  server/src/jobs/taskPlanDerive.ts lines ~110-120; reuse the same token boundary notion, export a helper from there if needed without
  changing its behaviour) of the form `name.ending` or `folder/.../name.ending`, where ending is one of:
  .ts .tsx .js .jsx .mjs .cjs .json .html .css .svelte .vue .md .toml .yaml .yml .py
  Each candidate is put through projectPath (server/src/jobs/projectPath.ts); a refused one is dropped; result deduplicated by pathKey,
  in request order. NOT paths: folders (`src/`), dotfiles without an ending (`.gitkeep`), package names (`@scope/name`, `@tailwind`),
  URLs (anything with `://`). Trailing sentence punctuation / surrounding parentheses / commas must not stop a path being found
  (e.g. "(svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte)" yields all four).
- In acceptPlanReply (server/src/jobs/planAccept.ts), plan mode only, AFTER the accept step's other fills (after addTsconfigForTsx /
  the plan_tsconfig_added event) and BEFORE the last tidy (tidyStoredPaths): each request path that no task lists (compare by pathKey)
  is added to: the only task when there is one; else the first task whose goal names it (goalNamesPathAt(goal, path) >= 0); else not added.
  Record ONE `plan_files_added` event when anything was added or left unplaced, detail clauses joined with "; ":
    `<path> added to task <n> (named in the job's request)`
    `<path> not placed (no task's goal names it)`
  (Emit no event when there is nothing to add.) Split mode is unchanged. With ctx.request undefined or empty, the step does nothing.
- Never mutate inputs.

Acceptance Criteria (this task's share of M63zzzzn-AC3):
- With run 2026-11-11T21-18-17-225Z-ac098s's request (verbatim below) and a one-task plan-mode reply listing only svelte.config.js,
  the stored task's files include vite.config.ts, src/app.html and src/routes/+layout.svelte; exactly one plan_files_added event whose
  detail says "(named in the job's request)"; `.gitkeep`, `src/` and `@tailwind` are not added.
- A two-task plan places a request path on the task whose goal names it and leaves a path no goal names unplaced (named in the event detail).
- Split mode with a request adds nothing; plan mode with no request adds nothing (and emits no such event).
- requestFilePaths unit cases for the non-paths above and for URLs.

The run's request (job 27d00832, from .harness/evidence/e2e/2026-11-11T21-18-17-225Z-ac098s/jobs/27d00832-cbfc-4153-80ee-da9fa70b62c2.json field "request"):
The src/ folder is still empty (just a .gitkeep), so I need a minimal SvelteKit bootstrap in place before Tailwind can be wired up. Initialize the basic SvelteKit structure (svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte), then install tailwindcss, postcss, and autoprefixer as dev dependencies with bun, create tailwind.config.js and postcss.config.js at the project root, and add the @tailwind base/components/utilities directives to a new src/app.css that gets imported in the layout so it loads on every page.

Relevant Files:
- server/src/jobs/planAccept.ts (acceptPlanReply lines ~159-246, PlanAcceptContext ~41-52)
- server/src/jobs/taskPlanDerive.ts (wholeTokenPattern, goalNamesPathAt)
- server/src/jobs/projectPath.ts (projectPath, pathKey)
- server/src/jobs/taskPlanScenarioFiles.ts (filesAddedDetail, for style only)
- existing tests for patterns: server/src/jobs/planAcceptPathTidy.test.ts, server/src/jobs/planAccept.test.ts

Files Allowed To Change:
- server/src/jobs/requestPaths.ts (new)
- server/src/jobs/requestPaths.test.ts (new)
- server/src/jobs/planAcceptRequestFiles.test.ts (new)
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlanDerive.ts (only to export an existing helper; no behaviour change)

Constraints:
- Follow existing repository patterns (FR-referencing doc comments, bun:test).
- Do not change unrelated behaviour. Prompts, schemas, validatePlan's turn-downs, the derive/gate/placement/fill steps and their events, split checks, projectPath, the worker file guard: unchanged.
- Do not introduce dependencies. Do not weaken tests; no existing test file's expect lines change.
- Red -> Green -> Refactor: write the new tests first and see them fail.

Tests:
- cd server && bun test src/jobs/requestPaths.test.ts src/jobs/planAcceptRequestFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzn-T1-worker.log.
