# Diagnosis: run 2026-11-11T21-18-17-225Z-ac098s (e2e-front-end-screen)

## Where it went wrong

The run stopped in the first job of the feature (job 27d00832, "set up Tailwind in the SvelteKit project"). The job ended
in state `waiting_for_you` / `task_question`: the worker model asked "generate the project with `bun create svelte` or make
the files by hand?", and the runner does not answer task questions, so the run failed. The owner's real server stayed idle
the whole time (report.md, runner.log), so this is not a busy-server stall.

The question was only the last step. The job went wrong earlier, at the job plan (21:32:32). The planner's one task listed
its files as:

- `svelte.config.js`
- `vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.csstailwind.config.jspostcss.config.jspackage.json`
- `tailwind.config.js`, `postcss.config.js`, `src/app.css`, `package.json` (added by the server's own fill step)

The second entry is seven paths run together into one string, with a typo (`svlte`). The plan was accepted anyway (event
`plan_accepted`, with no path refusal). Because of this, three files that the job's own request names — `vite.config.ts`,
`src/app.html` and `src/routes/+layout.svelte` — were not among the task's files. The worker kept trying to write them and
was refused every time (`Rejected: "vite.config.ts" is not one of this task's files (...)`, several times across both tries;
same for `src/app.html`). With no way to build the SvelteKit skeleton the request asked for, the task failed, was retried,
retried fresh, the split planner gave no usable split in two tries (its second try copied the same run-together entry),
and the worker fell back to asking a question.

A second, smaller fault showed in the same task: `bun run lint` (Biome) failed on `src/app.css` with "unknown at-rule:
tailwind" for `@tailwind base;`. The approved check requires `src/app.css` to contain `@tailwind base`, and the worker could
not change the lint settings because `biome.json` was not one of its files either (refused twice). So even with the skeleton
files allowed, this task could not have passed lint as set up.

## Why

Mostly the model's answer, but the code let it through. The planning model wrote a malformed file list: several file names
glued together into one entry. The plan-accept step (`server/src/jobs/planAccept.ts`, `tidyStoredPaths` through
`server/src/jobs/projectPath.ts`) only refuses paths that climb out of the project, are absolute outside it, are empty, or
contain backslash / newline characters. A string like `vite.config.ts.src/app.htmlsrc/routes/...` is a legal-looking
relative path, so it was stored as-is. Nothing checks that the files the job request names explicitly
(`vite.config.ts`, `src/app.html`, `src/routes/+layout.svelte`) end up in some task's file list, so the gap was not caught.

The lint fault is not the model's doing: the TypeScript starter kit's Biome setup rejects Tailwind's `@tailwind` directives,
while the approved check (and Tailwind 3 itself) needs them, and `biome.json` is outside every task's file list.

## Proposed fix

Code fixes, in the plan-accept step (fault stage: job plan):

1. **Reject or split run-together file entries.** In plan accept (and the split path, which shares it), treat a file entry
   as malformed when another listed file, or a path named in the job's request, appears inside it as a substring that does
   not start at a folder boundary (here `tailwind.config.js`, `postcss.config.js`, `package.json` and `src/app.css` all sit
   inside the long entry), or when a folder segment carries a file extension followed by more text (`vite.config.ts.src`).
   When the entry can be cut cleanly at the known names, replace it with those names (auto-correct, recorded as a
   `plan_paths_tidied` event); otherwise send the plan back to the planner with a reason such as `Task 1 lists
   "vite.config.ts.src/app.html..." which looks like several file names joined together; list each file separately.`
2. **Cover files the request names.** Extract explicit file paths from the job's request (the same way goals are scanned
   for file names in the split check, FR193) and, after the plan is accepted, add any that no task lists to the task whose
   goal or scenarios fit best (or to the only task, as here), with a `plan_files_added` event. That alone would have let the
   worker write `vite.config.ts`, `src/app.html` and `src/routes/+layout.svelte` in this run.
3. **Tailwind vs. lint (secondary).** When a task's files include a CSS file and the project depends on (or a task adds)
   `tailwindcss`, either add the project's lint config file (`biome.json`) to that task's files, or have the TypeScript
   starter kit's Biome config accept Tailwind directives in CSS (Biome's CSS parser option for Tailwind directives). Either
   is mechanical and removes the "unknown at-rule: tailwind" failure class.

No prompt change is proposed; all three are deterministic code checks.
