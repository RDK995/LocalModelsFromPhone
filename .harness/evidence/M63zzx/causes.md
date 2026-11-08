# M63zzx-T1: why the 7 runner tests fail (diagnosis only; nothing fixed)

Main tree HEAD when run: 3893f3d3 (code identical to adff7097 for server/). Date 2026-11-08.

## Result in one line

All 7 share ONE cause and ONE introducing commit:

- First bad commit: 9872f3f3 "M63zzr T3: main() switches the check menu on; the dry run's stub answers with menu picks and still gives one pass then the planted fail (FR164 (2), (3), AC162 (b), (c))".
- Last good commit: 16d8c970 "M63zzr T2b: a menu job's proposal request no longer offers the feature checks' steps as new steps (FR164 (1))" (its direct parent).
- Tests 1-3 are failures from the cause directly. Test 4 is the cause plus a hang. Tests 5-7 are NOT failures of their own: they pass alone and only fail because test 4's timeout kills the shared test server.

## Runs (all from `<tree>/server`, foreground, one at a time)

| Tree | Command | Exit / result |
|---|---|---|
| main, HEAD 3893f3d3 | `bun test scripts/e2e-runner.test.ts` | fail: 6 pass, 2 fail (tests 1, 2) |
| main, HEAD 3893f3d3 | `bun test scripts/e2e-runner-failures.test.ts` | fail: 3 pass, 5 fail (tests 3-7), 121.94 s |
| worktree 16d8c970 (last good) | `bun test scripts/e2e-runner.test.ts` | pass: 8 pass, 0 fail |
| worktree 16d8c970 (last good) | `bun test scripts/e2e-runner-failures.test.ts` | pass: 8 pass, 0 fail |
| worktree 9872f3f3 (first bad) | `bun test scripts/e2e-runner.test.ts` | fail: 6 pass, 2 fail (same 2) |
| worktree 9872f3f3 (first bad) | `bun test scripts/e2e-runner-failures.test.ts` | fail: 3 pass, 5 fail (same 5; the 120 s timeout test among them) |

Each worktree was detached, `bun install`ed, and removed after. 9872f3f3 is the very next commit after 16d8c970, so no further bisecting was needed. The tests had last passed at the M63zj/M63zk commits (acaccc56) and also pass at 16d8c970.

## Mechanism (common)

- 9872f3f3 changed server/src/index.ts: new `mainJobsOptions()` (about lines 118-136) builds the job options for `main()` with `checkMenu: true`. The test server (scripts/test-server.ts line ~216 spawns `bun src/index.ts`) therefore always runs with the check menu on. Both runner test files start that server.
- With the menu on, a feature job's checks must be made only of menu phrases. `server/src/jobs/checkMenu.ts:662` rejects any step with `new_step`: "menu jobs pick only listed steps, not a new step".
- Both test files' stub model (`checkFor(...)` with `then: [{ new_step: ... }]` at e2e-runner.test.ts:25-31 and e2e-runner-failures.test.ts:32-38, used by `ANN` in the planning reply and the checks fix-up reply) answers with `new_step` checks. The server rejects them 3 times at the "feature checks for job 1" fix-up and pauses the feature: "The checks fix-up (feature checks for job 1) did not fit the expected form 3 times ... menu jobs pick only listed steps, not a new step." No job is ever made.
- Second change in the menu path: the proposal request's JSON shape is `feature,scenarios,not_checked`, not `feature,scenarios`. The tests' stubs key on `kind === "feature,scenarios"` for the job proposal, so (once past the fix-up) the proposal call would also fall to the unscripted `{}` answer. The dry-run stub scripts/e2e-stub-model.ts was updated by the same commit for exactly these two things (MENU_CHECK; `feature,scenarios,not_checked`) and is the pattern to copy.
- The planning hypothesis ("check-menu changes in M63zzu/M63zzv") is wrong: M63zzu/M63zzv are not involved; the commit is M63zzr T3 (menu made on by default). 127.0.0.1:65000 in the packet was not a stub; it was the test server's own random port in that run (the log shows 65082; I saw 50166, 50335, 50511). The refusal is the dead test server (below).

## Per test

### 1. e2e-runner.test.ts "M63zj-AC1/AC2/AC3 from the command line" (and 2. "M63zj-AC3 run folder report")
- Last good 16d8c970, first bad 9872f3f3 (commands above).
- Mechanism: the common one. Test 1: runner exits 1 with the feature paused at the checks fix-up (expect at :157, exit code 0). Test 2 only reads the run folder test 1 left, so it fails at `expect(report).toContain("PASS")` (:202) because the report says Result FAIL. Test 2 has no cause of its own; it is fixed when test 1 passes.
- Proposed fix (stub fixtures only), tested in a throwaway worktree at HEAD (not kept): in e2e-runner.test.ts replace `checkFor`/`ANN`/`ANN_REWRITTEN` with menu checks in the same form as `MENU_CHECK` in e2e-stub-model.ts (given "the project folder has a package.json", when "I look at the project files", then "the file {string} contains {string}" with `src/greet.ts` and `toUpperCase`), change the proposal reply key from `"feature,scenarios"` to `"feature,scenarios,not_checked"`, and make the `tasks` reply cover the approved scenario names. With only that change the run reaches done (7 pass, 1 fail), the run-folder test (2) passes, and test 1 fails only at expect line 169 (see below).
- Expect-line impact for test 1: YES, an expect line cannot stay. The FR131 rewrite this test asserts (`posts.filter(approve).length` toBe 2 at :169, `last?.n` toBe 2 at ~:181, last approved proposal named "Shout loudly at Ann" at ~:182) is the untestable send-back after step-definition exhaustion (src/jobs/jobs.ts:2303, :378-400). A menu job has no step definitions to exhaust, and in the experiment the job was approved once and went to done (1 approve, proposal n=1). The comment on :169 and the stub's `files` / REWRITTEN_STEPS replies are dead for a menu job. Options for the fix milestone: (a) change :169 to 1 and the n/name lines to proposal 1 (changes expects, needs the owner's class OK), or (b) keep the expects and make the stub provoke the other send-back routes (FR130 scenario-review send-back, jobs.ts:397-405, by a failing `verdict` from the review stub) which I did NOT try and may not give a second approval. I cannot say (b) works.

### 3. e2e-runner-failures.test.ts "M63zk-AC1 the current job becomes stuck"
- Last good 16d8c970, first bad 9872f3f3.
- Mechanism: the common one. Mode "bad-proposal" expects the job to exist and be stuck by an unusable proposal; instead the feature pauses at the checks fix-up before any job, so `feature.jobs[0]` is undefined (:261). Failure seen in isolation order of the full file.
- Proposed fix: same stub fixture change in e2e-runner-failures.test.ts (menu `ANN` at :32-38; proposal reply key `feature,scenarios,not_checked`: line ~64 `if (kind === "feature,scenarios") return mode === "bad-proposal" ? "{}" : proposalOf(ANN);`). No expect line should need changing (not run, because the full file takes minutes; the failing assertion is a symptom of no job existing).

### 4. "M63zk-AC1 the current job becomes stopped"
- Last good 16d8c970, first bad 9872f3f3.
- Mechanism: the common one, plus a hang. Mode "hold-job" holds a model call whose kind starts with `files`; the stub's `files` call is only made for a job that is at step definitions. No job is ever made, so `await current.held` (:279) never resolves and the test hits its 120000 ms limit. When bun times the test out it kills the shared test server (observed: the server process was alive and listening for the whole test, then a zombie at the instant of the timeout; verified at an 8 s limit in a throwaway worktree copy). The afterEach then fails with `ConnectionRefused` on its GET /v1/features (:155).
- Proposed fix: the stub fixture change above, and make the model call the test holds a call a menu job really makes. For a menu job there is no `files` call, so hold-job needs a different hold point (for example the `tasks` or `action` call); that is a change to the stub's hold condition at ~:128 (`kind.startsWith("files")`), not to an expect. No expect line needs changing.

### 5, 6, 7. "M63zk-AC2 stall", "M63zk-AC2 refused route", "plan guard M63zk-AC2"
- NOT failing on their own. Each passed alone at HEAD in the main tree (`bun test scripts/e2e-runner-failures.test.ts -t "<name>"`: stall 1 pass 83 expects; refused route 1 pass; plan guard 1 pass).
- Mechanism: cascade from test 4. After test 4's timeout kills the test server, tests 5-7 run their afterEach/ask against a dead server (`ConnectionRefused`, :155 / :81). They need no change of their own; they go green when test 4 no longer times out (or, belt and braces, the file could be made not to depend on one server surviving, which is a larger change not needed here).
- Expect-line impact: none.

## The untracked scripts/e2e-runner-package.test.ts

Could not affect these tests: it uses `Bun.serve({ port: 0 })` stand-ins (line 74), its own `mkdtempSync` folder (line 15), and calls only `runFeature`/`packageAnswerFor` from e2e-runner against that stand-in. It uses no fixed port and no shared folder, and does not start the test server. Not modified.

## Other notes

- The failures-file full run takes about 122 s because of test 4's timeout; it leaves "killed 1 dangling process" in the output (bun killing the leftover server at exit).
- Nothing in the main tree was changed except this file. All worktrees under /tmp/m63zzx-bisect were removed.
