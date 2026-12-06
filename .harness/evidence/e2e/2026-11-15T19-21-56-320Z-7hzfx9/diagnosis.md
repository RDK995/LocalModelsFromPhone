# Diagnosis: run 2026-11-15T19-21-56-320Z-7hzfx9 (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is a real app failure, not a busy-server stall.

## Where it went wrong

Job 2 ("Implement submit logic", eb66e694), task 1 ("Create src/index.ts with submit button wiring logic") got stuck after 5 attempts. The cause was the same in every attempt: the unit test passed, the lint passed, but the green typecheck (`bun run typecheck` = `tsc --noEmit`) failed with
`TS2584: Cannot find name 'document'. ... Try changing the 'lib' compiler option to include 'dom'` and `TS2304: Cannot find name 'HTMLButtonElement'` / `'HTMLDivElement'`.

The project's tsconfig.json (from the TypeScript starter kit) has `"lib": ["ES2022"]` with no `"DOM"`. The task's allowed files were `src/index.ts`, `src/index.html`, `package.json` (after the split; before the split the list also had no tsconfig.json). The worker saw the right fix and tried it **eight times**: search/replace and whole-file edits of tsconfig.json to add `"DOM"` to `lib` at 19:29:02, 19:29:22, 19:30:30, 19:30:41, 19:31:00, 19:31:07 and 19:31:19 (all `outcome: invalid`, because tsconfig.json is not one of the task's files). Its own finish summaries say so: "tsconfig.json cannot be modified in this task". It then tried workarounds that cannot work: editing package.json, and asking for type packages (`@types/happy-dom` and `@types/dom-mediacapture-track`, which do not exist; `@types/jsdom@23.0.0`, which has no such version; `@types/web@0.0.23` and `@types/bun@1.4.2`, which installed but did not help). The task question "Which solution best resolves the TypeScript DOM type errors?" was answered "Add DOM to the lib array in tsconfig.json", which the task was still not allowed to do.

## Why

This is a code gap, not a bad model answer. The model found the correct fix early. The server's file rules blocked it.

The server already has two rules for this exact problem, but neither fired here:
- `addTsconfigForTsx` (server/src/jobs/taskPlanPlaceholder.ts, called from planAccept.ts) adds tsconfig.json to a task when tsconfig cannot compile browser code (no `jsx`, or `lib` without DOM). But it only looks at tasks that list a `.tsx` file (`files.some((f) => f.endsWith(".tsx"))`). This job is vanilla TypeScript (`.ts` + `.html`), so the rule skipped it.
- `setTsconfigForReact` (server/src/jobs/reactTsconfig.ts, called after an allowed install in jobs.ts) adds `"DOM"` to `lib`, but only after a `react-dom` install. No React package was asked for.

The server even knew this job was browser code: at 19:26:03 it logged `interaction_deps_added` (happy-dom added because the checks open and click in a page), and the task lists `src/index.html`. Yet no step made tsconfig.json able to typecheck `document`. So a plain-TypeScript front-end job whose code touches the page could never pass the typecheck, whatever the model wrote (short of casting everything to `any`, which the code should not invite).

A smaller side issue: the task question offered, and the stand-in chose, an answer the task's file rules then forbade. That made the question useless, but it is a result of the same gap.

## Proposed fix

A code fix, in two parts. No prompt change.

1. **Set DOM up front for browser jobs (main fix).** In a TypeScript project whose tsconfig.json has a `lib` list without `"dom"`, when the job is browser code, the server adds `"DOM"` to `compilerOptions.lib` itself before the tasks run, and adds tsconfig.json to the files of the first task that writes the browser code so the change is committed with it. "Browser code" means any of: a task lists a `.html` or `.tsx` file, or the job's checks use the open/type/click steps (the same `usesInteractionSteps` test that already adds happy-dom in jobs.ts). Reuse the lib part of `setTsconfigForReact` (plain JSON only; a missing, commented or odd-shaped file is left alone and logged as `tsconfig_not_set`), and record an event such as `tsconfig_dom_added`. The easy spot is right after `interaction_deps_added` in jobs.ts, plus widening the `.tsx`-only check in `addTsconfigForTsx` to `.html` tasks.

2. **Safety net from the typecheck output.** When a task's typecheck fails with TS2584 naming `'dom'` (or TS2304 on an `HTML...Element` name) and tsconfig.json's `lib` lacks DOM, the server applies the same DOM fix, adds tsconfig.json to the task's files, and reruns the checks before counting the attempt as failed. This catches browser jobs part 1 did not spot.

Tests to add: a vanilla `.ts` + `.html` job with a starter tsconfig of `"lib": ["ES2022"]` gets `"DOM"` added and tsconfig.json in the task's files; a job with no browser signals leaves tsconfig.json alone; a tsconfig with comments is left alone and logged as not set; a typecheck failure with TS2584 `'dom'` triggers the safety net once.
