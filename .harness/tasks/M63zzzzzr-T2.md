TASK M63zzzzzr-T2   (tier: Top, model opus, reason CROSS_CUTTING - changes the task commit path that every TypeScript task goes through; a wrong refusal blocks commits, a wrong pass lets a broken package list through)

Read first: .harness/tasks/_M63zzzzzr-rules.txt (session rules, test groups).

Goal:
FR234 (2) only: a package-list guard just before a task commit. A package that the task's changed code imports, that is installed in node_modules but missing from package.json, is put back from the job's allowed request before the commit, or the commit is refused with a plain message naming it. Built red -> green -> refactor.

Relevant Requirements:
FR234 (2) and AC233 in .harness/requirements.md (grep -n 'FR234' / 'AC233'; read the full bullets). Milestone M63zzzzzr ### Outcome in .harness/milestones.md (grep -n '^## M63zzzzzr'). Diagnosis: .harness/evidence/e2e/2026-11-15T07-43-52-754Z-dgvikd/diagnosis.md (fix 2). FR234 (1) (restore on resume) is ALREADY DONE in commit 0142154f (RunContext flag restoreOnResume) - do not change it.

Exact behaviour:
(A) New pure helper module server/src/jobs/importedPackages.ts (name may differ only if a clearly fitting existing module exists; say so). Input: source text (and optionally file name). Output: the set of package names imported. Collect bare specifiers from `import ... from "x"`, `import "x"`, `export ... from "x"`, `import("x")` with a string literal, `require("x")`; reduce `@scope/name/sub` -> `@scope/name`, `name/sub` -> `name`. Skip relative (`./`, `../`), absolute (`/`), `node:` and `bun:` prefixes, `bun` itself, and Node built-in module names (use `builtinModules` from "node:module", and their `/sub` paths such as `fs/promises`). Ignore matches inside comments if cheaply possible (state what you do). Unit tests in server/src/jobs/importedPackages.test.ts.
(B) In server/src/jobs/jobs.ts task commit path (~5150-5200; after the fail-first run and BEFORE the FR176 (1) lockfile step at the comment "FR176 (1): a package list changed without its lockfile..."), for TypeScript projects (use the same language detection the surrounding code uses) with a package.json at the worktree root:
  - For each of the task's changed .ts/.tsx/.js/.jsx/.mjs/.cjs files (the same changed-file list the commit uses), read it, take imported package names via the helper, skip names packageInManifest(worktree, "npm", name) finds (dependencies, devDependencies, peerDependencies - check packageInManifest covers all three; if it does not, do not change its behaviour for other callers, add the check in the guard).
  - A remaining name with `node_modules/<name>/package.json` present in the worktree is a gap. A name absent from node_modules is ignored (typecheck/tests already fail on it).
  - Gap with the job's latest allowed, exit-0 request for that npm package (same selection rule restoreAllowedPackages ~4677 uses): install it again by the same install path restoreAllowedPackages uses (installPackage + setUpAfterInstall), add the manifest and lockfile files (MANIFEST_FILES.npm and setUp files) to the files the commit stages, push ONE packages_restored event with detail `task N: put back in the package list before the commit: <spec>[, <spec>...]` (one event per commit covering all gaps put back).
  - Gap with no such request: do not commit; the attempt fails as a failed check: push ONE check_failed event and make the attempt's failure output/feedback read exactly "The package list does not name <name>, which <file> imports. Ask for it with add_package." (file = worktree-relative path; if several gaps, one line per gap; the check_failed detail follows the existing `task N: <first line>` convention). Follow how existing pre-commit refusals (e.g. the file guard) fail an attempt so the ladder behaves as for them. This new message text is new, not a change to an existing text.
  - Python projects, and TypeScript projects with no root package.json: unchanged (guard not run).
  Interpret sensibly where the code shape forces a choice and list each choice under Interpretations.

New tests (add to server/src/http/jobsResumeRestorePackages.test.ts, which T1 created; reuse its harness and the fake installer patterns of server/src/http/jobsPackagesRestore.test.ts; scripted worker; no fixtures added). NOTE: the T1 fake installer writes only package.json; for the guard cases you need node_modules/<name>/package.json present in the worktree and package.json lacking the package at commit time - arrange that in setup (e.g. the scripted worker's edit or the fake installer writes node_modules, and the manifest is reset/reverted).
 (c) AC2 put back: task's changed test file imports a package present in node_modules, missing from package.json, with an allowed exit-0 request in the job -> one packages_restored event with "put back in the package list before the commit", and the task's commit (`git show <task commit>:package.json`, and the lockfile file in `git show --stat`) lists it.
 (d) AC2 refused: same but no request -> no new commit for that task attempt; one check_failed whose detail/feedback names the package and the file ("The package list does not name <name>, which <file> imports").
 (e) AC2 no trip: changed files importing a listed package, a relative path, `node:fs`, `bun:test`, `bun`, `path`/`fs/promises` -> no guard event, commit as today.
 (f) Python project: guard not run (a cheap case, or justify via unit-level reasoning if the harness makes it costly; say which).
 Show (c) and (d) failing before the change (red evidence: failing test names).

Relevant Files:
- server/src/jobs/jobs.ts (commit path ~5150-5250, restoreAllowedPackages ~4677, packageInManifest ~4640, setUpAfterInstall ~4608, installPackage, MANIFEST_FILES)
- server/src/http/jobsResumeRestorePackages.test.ts (extend), server/src/http/jobsPackagesRestore.test.ts (pattern; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/importedPackages.ts (new)
- server/src/jobs/importedPackages.test.ts (new)
- server/src/http/jobsResumeRestorePackages.test.ts (add cases; T1's tests (a)/(b) keep their expect lines)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. All session rules apply.
- Existing expect lines in every existing test file stay unchanged. Tests that write fixture node_modules (jobsDomTestPreload, jobsJestDomMatchers, jobsJestDomTypes, jobsFreshRetryTestSetup, jobsPlaywrightSpecs, jobsWorkerActions, jobsChecks, jobsWorktree) must keep passing; if one fails because the guard trips, that is a design question - return BLOCKED naming it rather than editing its expect lines.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsResumeRestorePackages.test.ts src/http/jobsPackagesRestore.test.ts src/jobs/importedPackages.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsJobModel.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckResume.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsWorkerActions.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsFreshRetryTestSetup.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPlaywrightSpecs.test.ts src/http/jobsChecks.test.ts src/http/jobsWorktree.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new tests failing before the change: failing test names)
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
