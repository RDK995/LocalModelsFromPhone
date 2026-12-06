# Diagnosis: run 2026-11-21T01-13-46-154Z-lfw7h0 (e2e-list-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is not a busy-server stall.

## Where it went wrong

Job 1 of 3 ("Create HTML structure", job 338492ba) got stuck while building, before any task passed.
The job's request was rewritten to "In src/App.tsx, create the UI structure ... a text input, an 'Add' button, and a container", but its approved new check "Verify basic HTML structure" says
`When I open the page "index.html"` / `Then the page has an element "input" with the attribute "type" set to "text"`.

The starter project has no `index.html` and no `src/main.tsx`. The plan's one task listed `src/App.tsx`, `index.html` and `package.json` (index.html and package.json added by the server's plan fills), but not an entry file that mounts the App component into the page.
Over four attempts the check failed the same way, round and round:
- "no such file index.html" (01:43:45, 01:47:27);
- index.html written, but "the page has no input element" (01:44:07, 01:47:44) because App.tsx is never loaded by the page;
- after the split (01:48:49), the model wrote index.html with `<script type="module" src="/src/main.tsx">`, and the page step said "the script /src/main.tsx was not found" (01:50:08). `src/main.tsx` was not in the task's files (the split may only use the failing task's files), so the model removed the script tag instead (its own words: "Removed the script reference to a nonexistent main.tsx"), which left an empty page: "the page has no input element" again (01:50:36).
The same-failure stop then fired and the feature paused.

The split also put "Verify basic HTML structure" (needs the input and button) on the task that only makes index.html, and moved the actual input/button work to task 2.

## Why

A code gap, with the model's choices on top.
The check opens an HTML page, and the page only shows the React component if a module entry file (src/main.tsx) renders it into the page. Nothing in the plan fills knows that: the server adds the page file the check names (index.html) but never the entry file that joins the page to the component the request names (src/App.tsx). Without that file in the task's list, the coder had no allowed way to wire the page to the component, and the split could not add it either (sub-tasks may only use the failing task's files).
The model's answers made it worse but are not the root: it could have put a plain input and button straight into index.html, and when told main.tsx was missing it deleted the script tag rather than asking for the file. A weak model will keep doing this; the job's file list made the right answer unreachable.

## Proposed fix

Code fix in the plan fills (server/src/jobs/planAccept.ts, next to `placeScenariosWhereTheirFilesAre` / `addTsconfigForTsx`):

1. When a task carries a scenario that uses `I open the page "<page>.html"` and the job's request or any task's files name a `.tsx` component, add the page's module entry file to that task's files: the `src` of the page's `<script type="module">` if the page already exists, otherwise `src/main.tsx`. Record it as a `plan_files_added` event. Do the same in split mode for the sub-task that carries that scenario (allow this one derived file even though the failing task did not list it).
2. When neither the page nor the entry file exists in the worktree, have the server write a known-good pair before the first task (screen kit style): `index.html` with `<div id="root"></div>` and `<script type="module" src="/src/main.tsx"></script>`, and `src/main.tsx` that renders the default (or named `App`) export of `src/App.tsx` into `#root`. Then the coder only has to build the component, which is what the request asked for.
3. Optional guard: when the page step fails with "the script ... was not found", and that path is not in the task's files, the send-back text should say the file is missing from the task (so it is not "fixed" by deleting the script tag); with (1) in place this case should no longer happen.

Test: replay this job's locked scenario with an App.tsx that has the input and button; with the added entry file (or the written pair) the scenario passes, and the plan for this job lists src/main.tsx on the task that carries "Verify basic HTML structure".
