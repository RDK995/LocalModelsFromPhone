# Diagnosis: run 2026-11-15T07-43-52-754Z-dgvikd (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

The run resumed job 1 (Create basic screen structure) at task 2. Job 1 then finished and was signed off at commit 680f2df.
Job 2 (Add submit button and validation) got its own worktree from that commit. Its scenarios were approved, and then it
hit the red gate at once (07:50:36). The typecheck (`tsc --noEmit`) failed with:

    src/App.test.tsx(2,32): error TS2307: Cannot find module '@testing-library/react' or its corresponding type declarations.

The server rightly judged that no choice of checks could fix a compile error, so the job became stuck and the feature paused.

The broken file is not job 2's work. It is job 1's signed-off `src/App.test.tsx`, which imports `@testing-library/react`.
But job 1's signed-off `package.json` and `bun.lock` do not list that package. They list react, react-dom, @types/react,
happy-dom, @happy-dom/global-registrator and @testing-library/jest-dom only (the bun.lock diff has no `@testing-library/react`).

## Why

This is a code fault, not a model fault.

1. In the earlier run (2026-11-14T22-01-46), during job 1 task 2, the owner allowed `@testing-library/react@16.3.2`
   (package request 4) and `@vitejs/plugin-react@4.6.0` (request 5). Both installed with exit 0, but task 2 never
   committed, so they lived only in its uncommitted `package.json`/`bun.lock` and in `node_modules`.
2. The resume checkpoint rewound task 2 to commit ca9b1e4 (task 1's commit), and `resume()` in `server/src/jobs/jobs.ts`
   (about line 1456) called `resetJobWorktree`. That put `package.json` and `bun.lock` back to ca9b1e4, without those
   packages. `node_modules` is git-ignored, so the reset left the installed copy in place.
3. `startJob` builds a new run context with `restorePackages: false` (jobs.ts about line 2917). Only the in-run fresh retry
   (about line 3194) and the split path (about line 3235) set it to true. A resume never does. So
   `restoreAllowedPackages` (FR206 (2), jobs.ts about line 4677) never ran: no `packages_restored` event follows
   `resumed` in job 1's events, though the same function did restore those exact packages after the earlier in-run reset
   (22:35:41).
4. Job 1 task 2's tests and typecheck still passed in job 1's worktree because the leftover `node_modules` still held
   `@testing-library/react`. So the missing manifest entry went unseen, and task 2 was committed and signed off without it.
5. Job 2's new worktree ran a clean install from the committed manifest, so the package was really missing there, and the
   typecheck of the inherited test failed.

In short, packages the owner already allowed are re-installed after an in-run reset, but not after a resume reset. Leftover
`node_modules` then hid the gap until the next job.

## Proposed fix

A deterministic code fix in `server/src/jobs/jobs.ts`:

1. **Restore allowed packages on resume.** When `resume()` resets the worktree (or whenever `startJob` is called with the
   resume flag while the job has a worktree), seed the run context with `restorePackages: true`, so the first task attempt
   after the resume runs `restoreAllowedPackages` exactly as the fresh-retry and split paths do. It already skips packages
   the manifest at the reset commit has, so it is safe to run every time. The resume checkpoint keeps `package_requests`
   (marked unanswered only when pending), so the allowed requests are there to restore from.
2. **Guard before commit (removes the whole failure class).** Before a task commit (or at least at sign-off), check that
   every bare package import in the task's changed source and test files (here `@testing-library/react` in
   `src/App.test.tsx`) resolves to a package named in `package.json`. If one is missing and the job has an allowed, exit-0
   request for it, re-install it with the same install path, which records it in the manifest and lockfile. If there is
   no such request, fail the check with a plain message naming the package. This catches the gap however
   `node_modules` and the manifest came to differ, not just after a resume.

Test to add: resume a job whose stuck task had allowed packages installed but uncommitted. Assert that after the resume a
`packages_restored` event lists them and that the committed `package.json` contains them.
