TASK M63zzzw-T2 — an allowed react / react-dom install also installs the listed partner at the same exact version (FR193 (2), (4)(2); AC192 (b))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: a pure partner helper plus a small change in installPackage and one new event, job test on the injected install runner as oracle; installCommand must stay unchanged".

Context:
In run 7j7v7s the owner-allowed `bun add --exact react@19.0.0` left a hand-written react-dom range resolving to 19.3.1, and react-dom's own version check then failed every test. Owner-allowed installs run in workTask (server/src/jobs/jobs.ts ~3449-3475): `this.installPackage(job, index, worktree, answered)` (private, ~3808+, it builds argv with installCommand(worktree, entry) from server/src/jobs/packageInstall.ts:75, runs `this.limits.installRunner ?? runInstall`, records entry.install and a "package_install" check). Right after, for react-dom, the server sets tsconfig.json up and records a `tsconfig_set_for_react` event (~3455-3462) — the model for the new event. Note: jobs.ts has just been changed by task T1 (committed; edit-time lockfile sync in the edit branches and guardAndCommit) — do not alter that.

Goal:
(1) Add a pure exported helper in server/src/jobs/packageInstall.ts, e.g. `reactPairPartner(packageName: string, packageJsonText: string | null): string | null`: the pairs are react <-> react-dom and @types/react <-> @types/react-dom; returns the partner name when packageName is one of these four and the partner is listed in any of package.json's dependencies / devDependencies / optionalDependencies / peerDependencies; otherwise null (also null for unparsable or absent package.json). installCommand stays byte-for-byte unchanged.
(2) In installPackage (jobs.ts), only for registry "npm": read the worktree's package.json; when reactPairPartner gives a partner, the argv is installCommand(worktree, entry) followed by `<partner>@<entry.version>` (so `bun add --exact react@19.0.0 react-dom@19.0.0`, or `npm install --save-exact react@19.0.0 react-dom@19.0.0` on the npm-lockfile path); the recorded command (entry.install.command and the package_install check) is that full command. When that install succeeds (exit 0, not timed out), push an event { kind: "react_pair_installed", detail: `task ${task + 1}: ${partner}@${version} installed with ${package}@${version}` } (e.g. "task 1: react-dom@19.0.0 installed with react@19.0.0") and add one line to the returned text saying the server also installed the partner at the same version. With no partner (not listed, other packages, pypi), everything is exactly as at Baseline.
(3) Nothing else changes: the tsconfig_set_for_react step keeps its current trigger, the file guard, prompts, validatePackageRequest, the Python path.

Tests (Red first):
- new server/src/jobs/reactPairInstall.test.ts (unit): reactPairPartner for react with react-dom in dependencies -> "react-dom"; react-dom with react in devDependencies -> "react"; @types/react with @types/react-dom listed -> "@types/react-dom"; react with no react-dom listed -> null; left-pad -> null; null / bad JSON package.json -> null; and installCommand(worktree, { registry: "npm", package: "react", version: "19.0.0", ... }) still returns ["bun","add","--exact","react@19.0.0"] (unchanged single-package result).
- new server/src/http/jobsReactPairInstall.test.ts (job API with made-up model answers and limits.installRunner; model it on server/src/http/jobsReactTsconfig.test.ts / jobsPackages.test.ts): an allowed react@19.0.0 request in a project whose package.json lists react-dom gives the runner argv ["bun","add","--exact","react@19.0.0","react-dom@19.0.0"] and a react_pair_installed event with detail "task 1: react-dom@19.0.0 installed with react@19.0.0"; the same request when react-dom is not listed gives ["bun","add","--exact","react@19.0.0"] and no such event.

Relevant Files:
- server/src/jobs/packageInstall.ts
- server/src/jobs/jobs.ts (installPackage ~3808+; workTask install branch ~3449-3475)
- server/src/http/jobsReactTsconfig.test.ts, server/src/http/jobsPackages.test.ts (models; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/packageInstall.ts (only the new export)
- server/src/jobs/jobs.ts (only installPackage)
- server/src/jobs/reactPairInstall.test.ts (new)
- server/src/http/jobsReactPairInstall.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; a test server on another port is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files. Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes (no change to any model prompt string).
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ except where Files Allowed To Change says so.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/reactPairInstall.test.ts src/jobs/packageInstall.test.ts src/http/jobsReactPairInstall.test.ts src/http/jobsReactTsconfig.test.ts
cd server && bun test src/http/jobsPackages.test.ts src/http/jobsRedInstall.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
