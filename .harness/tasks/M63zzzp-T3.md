TASK M63zzzp-T3 — red replay test with a labelled score and a gate; baseline score and known-wrong.json

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new pure replay module and test over committed fixtures; gate behaviour settled by test-only broken checks".

Goal:
A seconds-long test that replays every saved red-stage test fixture through the shared red content check and fails when a good test is turned down or a fake test accepted (outside a known-wrong list), modelled on the plan replay (server/src/jobs/planReplay.ts and server/src/jobs/planReplay.test.ts, which read server/fixtures/plan-replies/).

Relevant Requirements:
- .harness/requirements.md FR186 (3), (4) and AC185 (c), (d) (grep -n 'FR186\|AC185' .harness/requirements.md; read in full).
- .harness/milestones.md section "## M63zzzp", "### Outcome" paragraph parts (d) replay test and (e) known-wrong list, and criterion M63zzzp-AC3.

Inputs already in the repository (from tasks T1, T2):
- server/src/jobs/redContent.ts: redContentCheck({ testFile, source, taskFiles, fileOwners, exists }) -> { reason | null, source, importsAdded, outOfTaskCheckerFault? } (read it for the exact signature; fileOwners there is a ReadonlyMap<string, number>).
- server/fixtures/red-tests/tests/*.json: one fixture per red finish, fields id, run_id, job_id, task, attempt, at, verdict, reason, test_file, text (string or null if not recoverable), task_files, task_rule, language, runner, file_owners (object path -> 1-based task), files (paths known to exist), auto_label ("good" | "none"), missing (array of strings, e.g. "files committed by earlier tasks"). Read server/scripts/red-test-collect.ts for the exact type.
- server/fixtures/red-tests/labels.json: { fake: [{ id, diagnosis, why }], good: [{ id, diagnosis, why }] }.

Specification:
1. New pure server/src/jobs/redReplay.ts:
   - labelOf(fixture, labels): labels.json first (fake / good), then auto_label "good", else "unlabelled".
   - replayRedTests(fixtures, labels, check = redContentCheck): per fixture { id, label, outcome: "accepted" | "turned down" | "context incomplete", reason (first reason when turned down) }. text null -> context incomplete. The exists view answers from fixture.files plus task-file-free facts as follows: complete view (missing empty) -> exists(p) = files includes p; incomplete view (missing non-empty) -> run the check twice, unlisted paths answering false then true; if the two verdicts (accepted vs turned down) differ the fixture is "context incomplete", else the shared verdict is used (so a verdict reached earlier, e.g. always-throws, is still judged). Pass test_file, text, task_files, file_owners (as a Map) to the check. No file system, network, model, worktree, or run of the replayed test.
   - gateWrong(results, knownWrong: string[]): sorted ids whose label is good and outcome turned down, or label fake and outcome accepted, and that are not in knownWrong. Unlabelled and context-incomplete results never count.
   - a formatter giving the summary line exactly "red tests: good accepted G of Gt, fake turned down F of Ft, unlabelled accepted U of Ut, K context incomplete" (Gt/Ft/Ut count fixtures of that label that are not context incomplete; K counts context incomplete), one line per wrong verdict (id and first reason, or "accepted"), and one line naming the out-of-scope checks: lint, unit exit code, timeout, crash before tests, broken runner name; only the test file, no test change, server-installed files.
2. New server/src/jobs/redReplay.test.ts: loads the committed fixtures, labels.json and known-wrong.json from server/fixtures/red-tests/ (resolve relative to the test file), prints the formatted lines with console.log, and expects gateWrong(...) toEqual([]). Further tests with small made-up fixtures and test-only broken checks: an accept-all check makes gateWrong non-empty on a fake fixture; a reject-all check makes it non-empty on a good fixture; changing an unlabelled fixture's verdict does not; a known-wrong id is excused; the incomplete-view rule (verdict differs by unlisted answer -> context incomplete; verdict reached earlier -> judged); the summary line format; the c0sinu good fixture (labels.json good id) is labelled good. The whole file runs in a few seconds.
3. New server/fixtures/red-tests/known-wrong.json: a sorted JSON array of the ids wrong at baseline (computed by running gateWrong with an empty list on today's check; expected empty or small). Report each listed id with its reason, and the baseline summary line, exactly as printed.

Acceptance Criteria:
- M63zzzp-AC3 as written in .harness/milestones.md.

Relevant Files:
- server/src/jobs/planReplay.ts, server/src/jobs/planReplay.test.ts (model)
- server/src/jobs/redContent.ts, server/scripts/red-test-collect.ts (inputs; do not change them)

Files Allowed To Change:
- server/src/jobs/redReplay.ts (new)
- server/src/jobs/redReplay.test.ts (new)
- server/fixtures/red-tests/known-wrong.json (new)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not change redContent.ts, the collector, the fixtures or labels.json; if a fixture or label looks wrong, report it rather than editing it.
- Another task (T4, server/scripts/e2e-driver*.ts) runs at the same time in the same tree. Do not touch its files and do not undo them.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplay.test.ts src/jobs/redContent.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit, time of redReplay.test.ts)
- Baseline output lines exactly as printed, and known-wrong.json content with each id's reason
- Unresolved issues
