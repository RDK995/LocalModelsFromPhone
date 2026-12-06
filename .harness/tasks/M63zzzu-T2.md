TASK M63zzzu-T2 — red content check accepts run vzcoje's red test, and the job API gets past the red content check (FR191 (3), AC190 (b), (d))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new tests only: extracting the real attempt-1 test from a saved job and writing a job-API red/green test with scripted model replies needs judgement about the existing http test harness".

Context:
Task T1 (already done in this tree) changed server/src/jobs/redTestShape.ts so testUsesTaskFiles also resolves a bare string literal (no '/', not a describe/it/test title) next to the test file, and usesNoTaskFileReason ends "Read <files> in the test file." when every candidate is non-importable (.html etc.). This task adds tests at the redContentCheck and job-API levels. It should need NO production code change; if a production change seems needed, stop and return BLOCKED explaining why.

Goal:
(A) New unit test server/src/jobs/redContentBareName.test.ts: take run vzcoje's ATTEMPT-1 red test text for src/index.test.ts from the saved job .harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json (find it in the job's model_calls / events / task_stages - it is the first worker edit writing src/index.test.ts, reading the page with path.join(__dirname, 'index.html') or path.resolve(__dirname, "index.html")). Embed that text VERBATIM as a constant in the test (or a fixture file under server/fixtures/ if that matches an existing convention - name the source path and the field you took it from in a comment). Call redContentCheck (server/src/jobs/redContent.ts) with the inputs the job had (test file src/index.test.ts, task files [src/index.html], plus whatever else redContentCheck requires, mirroring server/src/jobs/redContent.test.ts) and assert the result has no reason containing "does not use" (and is accepted / ok, per the result's shape). Use exists: (p) => false for src/index.html (the page does not exist yet) and true only for files that existed in that project if the check needs them. reason must be null (or at least contain no "does not use"; if some OTHER check turns it down, report that verbatim as an unresolved issue rather than changing production code).
(B) New job-API test server/src/http/jobsRedBareName.test.ts modelled on server/src/http/jobsRedTestShape.test.ts (same helpers, scripted model replies, test server - no real models, no 127.0.0.1:7789): a red/green job whose single task has files src/index.html with test file src/index.test.ts, whose worker's red test reads readFileSync(path.join(__dirname, 'index.html'), 'utf8') and fails because the page is missing, gets past the red content check: no check-failed event / worker request containing "does not use", and the job moves on past the red stage (e.g. red accepted / the test is protected, whatever jobsRedTestShape.test.ts asserts for its accepted case).

Relevant Requirements:
FR191 (3) in .harness/requirements.md (search "[FR191]"); AC190 (b), (d). Milestone M63zzzu-AC3 in .harness/milestones.md.

Acceptance Criteria:
- redContentBareName.test.ts passes, with vzcoje's attempt-1 test embedded verbatim and its source cited.
- jobsRedBareName.test.ts passes through the job API and asserts no "does not use" reason and that red is past.
- No existing test file and no production file changed.

Relevant Files:
- server/src/jobs/redContent.ts (redContentCheck ~24), server/src/jobs/redContent.test.ts (style)
- server/src/http/jobsRedTestShape.test.ts (job-API pattern), server/src/http/jobsRedGate.test.ts, server/src/http/jobsRedGreen.test.ts
- .harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json (read only)

Files Allowed To Change:
- server/src/jobs/redContentBareName.test.ts (new)
- server/src/http/jobsRedBareName.test.ts (new)
- a new fixture file under server/fixtures/ only if needed for the vzcoje test text

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzu-bare-name-task-file); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; test server 127.0.0.1:7799 is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/redTestShape.ts, server/src/jobs/redTestShapeBareName.test.ts; T2: server/src/jobs/redContentBareName.test.ts, server/src/http/jobsRedBareName.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/redContentBareName.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts
cd server && bun test src/http/jobsRedBareName.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGreen.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
