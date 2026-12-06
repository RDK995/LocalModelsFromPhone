TASK M63zzzp-T2 — red-test collector + CLI, the committed fixture set, and labels.json

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new script reconstructing test text from saved job records; settled by a fake-run-folder unit test and recorded counts".

Goal:
A collector that turns every red-stage finish in saved e2e run folders into one JSON fixture, a CLI that writes them, the first fixture set committed under server/fixtures/red-tests/tests/, and a hand-made server/fixtures/red-tests/labels.json.

Relevant Requirements:
- .harness/requirements.md FR186 (1), (2) and AC185 (a) (grep -n 'FR186\|AC185' .harness/requirements.md; read those lines in full).
- .harness/milestones.md, section "## M63zzzp" (grep -n '^## M63zzzp' .harness/milestones.md): its "### Outcome" paragraph describes exactly what the saved runs hold, how a red finish is told from a green finish, how the test text at a finish is rebuilt, where each piece of context comes from, the labels, and part "(b) fixtures" and "(c) labels". Read that paragraph in full; it is the specification. Criterion M63zzzp-AC1 is what this task proves.
- Model the code on the plan-reply collector: server/scripts/plan-replay-collect.ts and server/scripts/plan-replay-collect.test.ts (same style, CLI flags, fixture layout ideas; server/fixtures/plan-replies/).

Specification (summary; the milestone Outcome is authoritative):
1. New server/scripts/red-test-collect.ts exporting:
   - collectRedTests(runFolder: string): RedTestFixture[] — reads one run folder (.harness/evidence/e2e/<runId>/, with jobs/*.json job records); returns one fixture per red finish. A worker `finish` followed first by a red verdict (a red_passed event, or check_failed whose text has "Red stage:") is a red finish; finishes followed first by a green verdict are not fixtures. If red_test_* events exist, read them as well.
   - Test text at the finish = the red prompt's before-text of the test file (or empty for "(new file, does not exist yet)") with the conversation's assistant edit actions on the test file applied in order (whole-content edits replace; search/replace edits apply once); an edit that cannot be applied makes text null and adds "test text not recoverable" to missing.
   - Fixture fields: id, run_id, job_id, task, attempt, at, verdict ("accepted" | "turned down"), reason (saved reason or null), test_file, text, task_files, task_rule, language, runner, file_owners (path -> 1-based owning task, from the plan in effect), files (paths known to exist at the finish), auto_label ("good" when red was accepted and that task was later committed (task_committed "task <n>" after it), else "none"), missing (array of named missing parts, e.g. "files committed by earlier tasks" when a task_committed of the same job precedes the finish).
   - id = <runId>__<first 8 chars of job id>__t<task>-a<attempt>, with -<n> appended (n = 2, 3, ...) for a second finish in the same attempt. State in your return whether task is 0-based or 1-based in ids, and keep it consistent with the job record's task_stages.
   - addRedTests(evidenceDir: string, outDir: string, opts?): { added: string[]; skipped: string[] } — collects every run folder under evidenceDir (or a single run folder if given one; choose and document) and writes <outDir>/tests/<id>.json for ids not already present (idempotent by id; never overwrites; never writes labels.json or known-wrong.json). The driver will call this later (task T4), so keep it exported and side-effect free beyond writing those files.
   - CLI: bun run scripts/red-test-collect.ts --evidence <dir> --out <dir> (prints counts: run folders, jobs, red finishes, accepted / turned down, auto good, recoverable / not).
2. New server/scripts/red-test-collect.test.ts with a fake run folder made in a temp dir: a red finish and a green finish told apart; a search/replace edit applied; an unappliable edit marked not recoverable; "files committed by earlier tasks" named after an earlier task_committed; auto_label good only when accepted and later committed; idempotent addRedTests (second call adds nothing).
3. Run the CLI on the saved runs: from server/, bun run scripts/red-test-collect.ts --evidence ../.harness/evidence/e2e --out fixtures/red-tests ; commit-ready output in server/fixtures/red-tests/tests/. Planning counted about 49 red finishes (30 accepted, 19 turned down) in 38 run folders; report the exact counts and any difference.
4. Hand-made server/fixtures/red-tests/labels.json: { "fake": [{ "id", "diagnosis", "why" }], "good": [{ "id", "diagnosis", "why" }] }, with diagnosis = path of the run's diagnosis.md (.harness/evidence/e2e/<runId>/diagnosis.md). Fake: faso38 job 3fd82fa7 task 1 attempt-4 test (expect(false).toBe(true) with expect from 'expect', finish ~17:49:33Z); tbjuyo job ab1b6ec1 task 1 package.test.ts (reads files later tasks create); rbu9pd job 30a7f91b task 3 src/main.test.tsx (always throws); c0sinu job 93fdfa37 task 1 attempt-3 test (expect(false).toBe(true), never imports the page). Good: c0sinu job 93fdfa37 task 1 test of attempts 1-2 (imports ./+page.svelte, describe('+page.svelte', ...)), wrongly turned down at the time. The "task 1"/"attempt" numbers above come from the diagnoses and may be 1-based; find the matching fixture by reading the diagnosis and the fixture text, and say in your return which fixture id you chose for each and why. 44zbdm names no fake (its diagnosis calls the test fine); do not label it. If a named test has no fixture, stop and report it rather than inventing one.

Acceptance Criteria:
- M63zzzp-AC1 as written in .harness/milestones.md.
- red-test-collect.test.ts passes; the CLI run's counts are reported.

Relevant Files:
- server/scripts/plan-replay-collect.ts, server/scripts/plan-replay-collect.test.ts (model)
- .harness/evidence/e2e/2026-*/jobs/*.json (saved job records; read only)
- .harness/evidence/e2e/2026-11-09T*-faso38/, *-tbjuyo/, *-rbu9pd/, *-c0sinu/, *-44zbdm/ diagnosis.md (read only)

Files Allowed To Change:
- server/scripts/red-test-collect.ts (new)
- server/scripts/red-test-collect.test.ts (new)
- server/fixtures/red-tests/tests/*.json (new, generated)
- server/fixtures/red-tests/labels.json (new)

Constraints:
- Follow existing repository patterns (TypeScript, bun). No new dependencies.
- Never modify anything under .harness/evidence/ (read only; others' uncommitted work lives there).
- Do not change server/src/ in this task.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message (if a saved job record contains anything that looks like a token or key, do not copy it into a fixture). Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests. Never run the whole server suite.
- Existing tests' assertions must stay unchanged. Adding new tests is fine. If the work seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/red-test-collect.test.ts scripts/plan-replay-collect.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit)
- CLI counts on the saved runs (and differences from planning's ~49 / 30 / 19)
- Labels chosen: fixture id per label and why
- Unresolved issues
