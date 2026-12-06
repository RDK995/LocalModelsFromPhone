TASK M63zzzp-T1 — one shared red-stage content check (redContent.ts), called by checkRedStage with an injected exists view

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "extract-function refactor of checkRedStage's content checks behind a pure function; many existing job-API tests depend on identical reasons and events".

Goal:
Extract the red stage's content checks from checkRedStage (server/src/jobs/taskRedGreen.ts, the block from "let importsAdded" through the FR185 (3) outOfTaskDecision block, ~lines 79-107) into a pure exported function in a NEW file server/src/jobs/redContent.ts, e.g.
  redContentCheck({ testFile, source, taskFiles, fileOwners, exists }): { reason: string | null; source: string; importsAdded: string[]; outOfTaskCheckerFault?: string[] }
It does, in today's order with today's exact reasons: the addMissingBunTestImports repair (always, as today); then, only for JS/TS test files (same regex as today) when taskFiles is given: testUsesTaskFiles (usesNoTaskFileReason with taskCodeFiles), onlyFixedValueChecks (fixedValuesReason), alwaysThrowingTests (alwaysThrowsReason), hasNoChecks (noChecksReason), outOfTaskPaths + outOfTaskDecision (dropped -> outOfTaskCheckerFault; decision.reason). The checks run on the repaired source exactly as today (today checkRedStage writes the repaired file then re-reads it). exists is (path relative to the project root) => boolean. The function never touches the file system itself.

checkRedStage then: when the test file exists, reads it, calls redContentCheck with exists = (p) => existsSync(join(worktree, p)), writes the repaired source back when importsAdded is non-empty (as today), and returns exactly the same RedResult as today (same fields: importsAdded only when non-empty, outOfTaskCheckerFault only when dropped is non-empty, same reason strings, ok false + runs). When the test file does not exist, behaviour is as today. Lint, unit run, timeout, crash and broken-runner checks and the changed-files checks stay in checkRedStage unchanged.

Relevant Requirements:
.harness/requirements.md FR186 (3) and AC185 (b) (grep -n 'FR186\|AC185' .harness/requirements.md, read those lines). Milestone criterion M63zzzp-AC2 in .harness/milestones.md (grep -n 'M63zzzp-AC2').

Acceptance Criteria:
- New server/src/jobs/redContent.ts exporting the pure function (no fs use for the check; exists is injected).
- checkRedStage calls it; no duplicated content-check logic left in taskRedGreen.ts.
- IMPORTANT: server/src/http/jobsOutOfTaskFault.test.ts mocks the module ./redTestShape (mock.module). redContent.ts must import outOfTaskPaths (and the other helpers) from "./redTestShape" so that mock still applies; that test must pass unchanged.
- New unit tests in NEW file server/src/jobs/redContent.test.ts, run both with an exists view answering from a listed Set of paths and with a real temp-directory view (existsSync under a mkdtemp dir with files written):
  * faso38 shape: a test importing { expect } from 'expect' and the task's module, whose only check is expect(false).toBe(true) -> turned down with today's fixed-values reason (assert the exact string the existing helper gives).
  * rbu9pd shape: src/main.test.tsx whose body is: const mod = await import("./main"); followed by an unconditional throw new Error("src/main.tsx should not exist yet in the red stage"); taskFiles ['src/main.tsx','src/main.test.tsx'] -> the always-throws reason (if an earlier check fires first in today's order, assert what today's order gives and say so in the return).
  * c0sinu good shape: src/routes/+page.test.ts with import Page from './+page.svelte' and describe('+page.svelte', ...) holding a real expect on Page, taskFiles ['src/routes/+page.svelte','src/routes/+page.test.ts'], exists always false -> reason null.
  * c0sinu attempt-3 fake shape: same file, never imports the page, only expect(false).toBe(true) -> turned down.
  * a test missing its bun:test import gets importsAdded and the repaired source.
  * an out-of-task read of missing non-task 'src/lib/other.ts' is turned down when exists says false, and not when the listed view contains it.
  * without taskFiles only the repair happens (reason null).
- Existing tests named under Tests pass with assertions unchanged.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage)
- server/src/jobs/redTestShape.ts (helpers); server/src/jobs/redTestShape.test.ts, server/src/jobs/taskRedGreen.test.ts (style)
- server/src/http/jobsOutOfTaskFault.test.ts (the mock.module constraint)

Files Allowed To Change:
- server/src/jobs/redContent.ts (new)
- server/src/jobs/redContent.test.ts (new)
- server/src/jobs/taskRedGreen.ts

Constraints:
- Follow existing repository patterns. No behaviour change, no reason text change, no new dependencies. Do not weaken tests.
- Another task of this milestone runs at the same time in .harness/ only. Do not touch .harness/.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/jobs/planReplay.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsOutOfTaskFault.test.ts && bun test src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsPlanRedGreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command, typecheck exit)
- Unresolved issues
