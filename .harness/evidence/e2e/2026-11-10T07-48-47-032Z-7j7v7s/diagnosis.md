# Diagnosis: run 2026-11-10T07-48-47-032Z-7j7v7s

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

The one job (346442f3, "add index.html, src/main.tsx and src/App.tsx with a header") got stuck on its first task, "Initialize the Vite React project ... main entry point" (files package.json, src/main.tsx, tsconfig.json; test `bun test package.test.ts`).

1. Red stage passed on the second try (08:02:38): the test imports `./src/main`, which did not exist yet.
2. Green stage, attempt 1 (08:02:46 - 08:03:14): the worker hand-wrote package.json with ranges (`"react": "^19.0.0"`, `"react-dom": "^19.0.0"`, plus an unrequested `react-router-dom`), then asked to install `react@19.0.0` exactly. That `bun add --exact react@19.0.0` also resolved the hand-written ranges, so it installed `react-dom@19.3.1` next to `react@19.0.0` (the install output warns "incorrect peer dependency react@19.0.0"). From then on every `bun test package.test.ts` died inside react-dom with its version check: `if ("19.3.1" !== isomorphicReactPackageVersion) throw Error(...)` (checks at 08:03:14, 08:03:32, 08:03:49).
3. Green attempt 2 (fresh retry, 08:03:14 - 08:04:04): the worker saw the mismatch and rewrote package.json twice with matching versions (19.3.1/19.3.1, then 18.3.1/18.3.1). Neither edit changed what was installed in node_modules, so the test failed the same way. It also tried `bun pm ls react react-dom` to look, which is not on the allowed command list. The task ran out of its 12 turns.
4. Split (08:04:07): the first split was rejected (it named index.html and src/App.tsx, which were not the failing task's files). The second split was accepted but is broken: sub-task 1 is "Create src/main.tsx to mount a React app" with files package.json and tsconfig.json only, and sub-task 2 is "Create src/App.tsx ..." with the file src/main.tsx only. The plan normaliser then removed the file name from sub-task 1's goal, leaving "Create to mount a React app into the DOM.", and gave it no test command.
5. Sub-task 1 (08:04:10 - 08:04:53) could only touch package.json and tsconfig.json, could not write src/main.tsx or vite.config.ts (rejected at 08:04:37), installed vite, react 19.1.0, react-dom 19.1.0 and type packages, and edited package.json/tsconfig.json again. It used its 12 turns without passing its checks. Because a sub-task inherits the parent's ladder (split already used), the next rung was the owner question.
6. 08:04:55: the job asked "How should I proceed with this failed task?" and waited for an answer (`waiting_for: task_question`), which the test runner never gives. The run failed there.

## Why

The root cause is in the code, with the model's answers making it worse.

- **Code:** when the worker edits the dependency lists in package.json by hand, nothing re-installs packages before the next check. The server only brings the lockfile and node_modules in line with package.json at commit time (`guardAndCommit` -> `syncLockfile`, which runs `bun install`), and a commit only happens after the checks pass. So the checks kept running against a stale, mismatched node_modules (react 19.0.0 with react-dom 19.3.1), and the worker's correct fix (matching versions in package.json) could never take effect. The worker also has no allowed command to install or to list installed versions, so it had no way out. Separately, an allowed `add_package` for `react` does not check that `react-dom` already in the tree is the same version, although the two must match exactly.
- **Model:** the worker wrote version ranges straight into package.json instead of asking for exact installs, picked react 19.0.0 while react-dom resolved to 19.3.1, and added an unrequested `react-router-dom`. The split model then gave back sub-tasks whose goals and files do not match (the main.tsx goal got only manifest files; the App.tsx goal got main.tsx), and the normaliser cut the file name out of the goal, leaving a goal no worker can meet within those files.
- **Why it ended as a question:** the split sub-task inherits the parent's ladder, so after one failed attempt it went straight to the owner question, which the unattended runner does not answer. That stop is expected ladder behaviour; the failures that led to it are the problem.

## Proposed fix

Code fixes (deterministic), in order of value:

1. **Re-install after a dependency edit, before any check.** In the worker turn loop, after an `edit` to the manifest (package.json / pyproject.toml), compare its dependency sections with the previous copy using the existing `dependencySectionsChanged`; if they changed, run the existing `syncLockfile` path (`bun install`, or `uv lock` + `uv sync`) right away, record it as a `lockfile_sync` check, and feed a failure back to the worker as the turn result. Then a hand-written version fix takes effect at the next unit or typecheck run, and the lockfile is already in step at commit time. Test: a fixture worktree with react 19.0.0 and react-dom 19.3.1 installed, a worker edit setting both to 19.3.1, then a unit check — node_modules must show matching versions and the check output must not contain the react-dom version error.
2. **Keep react and react-dom in step on install.** When an allowed npm install names `react` or `react-dom` (and likewise `@types/react` / `@types/react-dom`) and the partner package is already listed in package.json, install the partner at the same exact version in the same command (`bun add --exact react@X react-dom@X`) and log it as an auto-correction event, like the existing `tsconfig_set_for_react` step. This removes the "react and react-dom differ" failure class entirely.
3. **Reject a split whose goal names a file the sub-task does not own.** In the split validator, if a sub-task's goal names a file (for example src/main.tsx or src/App.tsx) that is not in that sub-task's files but is in another sub-task's files or in the failing task's files, reject the split with that reason and ask again (the existing retry loop), instead of accepting it and later cutting the file name out of the goal. A goal must never be left reading "Create to ...": if removing a file name leaves a goal without its object, treat the split as unusable (`task_split_skipped`).

No prompt change is needed for any of these.
