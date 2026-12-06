TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new pure parser plus a bun-test isolation runner run on a real fixture in a temp project; ordinary implementation, not mechanical".

Goal:
Add a new module server/src/jobs/redIsolation.ts with (a) a pure failing-name parser for bun test output and (b) an isolation runner that runs one named test alone in a given tree, plus new unit tests, including a real-fixture test showing run ipthuz's locked test "POSTs message to /api/message on submit" fails in the full file and passes alone. This task does NOT wire anything into jobs.ts (that is task T2); it only provides the helpers T2 will call.

Relevant Requirements:
- FR201 (1) and (5), AC200 (a), (b): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3755-3798 (FR201) and 5437-5444 (AC200). Read them.
- Milestone criterion M63zzzze-AC1 (verbatim): "A pure failing-name parser reads bun test output's (fail) <describe> > <name> lines (one failure, several, none, nested describes) and the isolation runner, on a temp project holding run ipthuz's locked test for job 962ab0f9 (server/fixtures/red-tests/tests/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__t1-a2.json) and the call-70 src/App.tsx fixture, finds "POSTs message to /api/message on submit" fails in the full file and passes alone (AC200 (a), (b), FR201 (1))."

Interface (T2 depends on this; keep these names and shapes):
- `export function failingTestNames(output: string): string[]` - pure. Reads bun test's `(fail) <describe> > <name>` lines (bun prints e.g. `(fail) App > POSTs message to /api/message on submit [12.34ms]`; strip the trailing timing `[..ms]`, strip ANSI colour codes, keep the describe path joined by " > " exactly as bun prints it, de-duplicate keeping first-seen order). Nested describes give `A > B > name`. No failures -> []. Check real bun output format yourself (bun version in this repo) by running a tiny failing test in a temp dir.
- `export function isolationFilter(name: string): string` - the value passed to bun test's name filter (`-t` / `--test-name-pattern`) that selects exactly that one test. Find out yourself how bun matches -t against nested names (bun joins describe and test names with a space, not " > ", and treats the pattern as a regex): escape regex metacharacters, convert " > " separators to what bun matches, anchor so a test whose name is a prefix/suffix of another does not also run. Unit-test it on names containing regex characters such as "/", "(", ".", "?".
- `export async function runIsolated(input: { worktree: string; testFile: string; name: string; unitCommand: string; timeoutMs?: number }): Promise<{ argv: string[]; ok: boolean; exit_code: number | null; output: string; duration_ms: number }>` - runs the unit command's words (e.g. "bun test") plus the test file plus the name filter, with cwd = worktree, no shell, and reports the result. `ok` means exit 0 AND at least one test ran (bun exits non-zero when the filter matches nothing - make sure a "0 tests matched" run is ok:false). Follow how server/src/jobs/taskChecks.ts spawns check commands (timeouts, env, output capture) - reuse its spawn helper if one is exported, otherwise mirror its approach. If its check-record shape (what `runTaskChecks` pushes into job.checks) can be returned or built from this result without changing taskChecks.ts behaviour, also export a small `isolationCheckRecord(...)` helper producing that record shape, so T2 can push it into job.checks; read `runTaskChecks` / the CheckRecord type to match it.
- `export const MAX_ISOLATION_NAMES = 3`.
- `export function isBunTestRunner(unitCommand: string): boolean` - true only when the unit command's first two words are `bun test` (Python's `uv run pytest` -> false).

Fixtures:
- Commit the call-70 green src/App.tsx as a new fixture file under server/fixtures/red-tests/ (e.g. server/fixtures/red-tests/sources/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__call70__src-App.tsx, or a .json holding {path, content, source}). Take it from `model_calls` index 70 (check whether the index is 0- or 1-based by looking at the record: it is the green-stage worker call whose reply writes/edits src/App.tsx and whose next check gives `Expected: 1 Received: 2`) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-11T00-26-16-109Z-ipthuz/jobs/962ab0f9-056b-4737-898e-eaf0430a7320.json. If that call is a search/replace edit rather than a whole file, reconstruct the resulting whole src/App.tsx from the record and say how in your Summary. Record in the fixture where it came from.
- The locked test text is the `text` field of server/fixtures/red-tests/tests/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__t1-a2.json (test_file src/App.test.tsx). It imports bun:test and @testing-library/react and needs a DOM (happy-dom). server/ already has @testing-library/react, @happy-dom/global-registrator and happy-dom installed in server/node_modules; look at how server's own bunfig.toml / test preload sets up happy-dom, or write a small preload in the temp project. A temp project created under a directory inside server/ (e.g. a mkdtemp under server/.tmp-… or os tmpdir with a node_modules symlink to server/node_modules) can resolve those packages; pick what works and clean up the temp dir after the test. Do not run any network install if the symlink approach works.

Acceptance Criteria:
- New server/src/jobs/redIsolation.test.ts: failingTestNames on one failure, several failures, none, nested describes, ANSI/timing noise; isolationFilter escaping/anchoring cases; isBunTestRunner true for "bun test", false for "uv run pytest".
- New real-fixture test (in redIsolation.test.ts or a separate server/src/jobs/redIsolationFixture.test.ts): temp project holding the locked src/App.test.tsx and the call-70 src/App.tsx; running the full test file fails and failingTestNames of its output includes "App > POSTs message to /api/message on submit"; runIsolated for that name returns ok:true; and runIsolated with a name that matches no test returns ok:false.
- Write the tests first and see them fail (red), then implement (green).
- Existing tests unchanged; typecheck passes.

Relevant Files:
- server/src/jobs/taskChecks.ts (read: spawn/timeout/check record pattern)
- server/src/jobs/redEndings.ts, server/src/jobs/redEndings.test.ts (style of a recent small pure module and its tests)
- server/src/jobs/redReplay.ts (how red-test fixtures are loaded)
- server/bunfig.toml and any test preload in server/

Files Allowed To Change:
- server/src/jobs/redIsolation.ts (new)
- server/src/jobs/redIsolation.test.ts (new)
- server/src/jobs/redIsolationFixture.test.ts (new, optional)
- server/fixtures/red-tests/sources/ (new fixture file(s) only)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not change unrelated behaviour; do not edit jobs.ts or taskChecks.ts.
- The new fixture must not be picked up by the red replay as a red-test fixture (do not put it in server/fixtures/red-tests/tests/; check that redReplay's loader only reads tests/ and labels.json; run the red replay test to confirm).
- Do not weaken tests: do not edit existing test files.
- No prompt or schema text changes.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; files under .harness/ and untracked files you did not create are not yours.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Run tests only in the foreground, at most ~8 files per bun test run; never the full suite; never background a command; no sleep/poll loops.
- Another worker is editing .harness/milestones.md at the same time; do not touch .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redIsolation.test.ts $(ls src/jobs/redIsolationFixture.test.ts 2>/dev/null) src/jobs/redContent.test.ts src/jobs/redEndings.test.ts src/jobs/taskRedGreenClimbing.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary (how bun -t matches nested names; which model_calls index was used and whether App.tsx was reconstructed)
- Files changed
- Tests run
- Test result (pass/fail counts per run)
- Unresolved issues
