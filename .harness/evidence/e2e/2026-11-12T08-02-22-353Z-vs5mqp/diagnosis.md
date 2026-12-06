# Diagnosis: run 2026-11-12T08-02-22-353Z-vs5mqp (e2e-word-count)

## Where it went wrong

The first job (word counting) was built and reached sign-off. The second job ("Add CLI interface",
job 78026487) planned one task: add argument handling to `src/index.ts` and a `start` script to
`package.json`, tested by `src/index.test.ts`.

- Red stage (09:29:58): the model wrote `src/index.test.ts` with 12 tests; 7 failed and the red
  gate accepted it ("fails as expected"). The file was then locked (protected test, sha256 493b14…).
- One of the failing tests, "package.json start script > package.json contains a start script",
  reads the file with `Bun.file("../package.json")`. bun test runs from the worktree root, so that
  path points one folder *above* the project. At red it already failed with
  `ENOENT: no such file or directory, open '../package.json'` — not because the script was missing.
- Green attempts 2 and 3 (fresh conversation): the worker made the other 11 tests pass, but the
  package.json test kept failing with the same ENOENT (`11 pass, 1 fail`). The worker tried
  `--cwd .`, `bun test src/`, `bun run test`, `--bail`, `-t` filters — nothing it was allowed to
  change could fix it, because the broken line is in the locked test file. The isolation re-run
  (09:32:25) confirmed the test fails alone too.
- The task split was skipped (planner gave no usable split in 2 tries), and the job asked a task
  question ("The CLI task failed repeatedly. How should we proceed?"), which the runner does not
  answer. The run ended there.

The owner's real server stayed idle for the whole run; this is not a busy-server stall.

## Why

The cause is a bug in the test the model wrote in the red stage (the model's answer), which the
code then let through and locked:

1. The red gate's "reads a file outside the project" rule (FR189 (4), `outsideEnoentOnly` in
   `server/src/jobs/redCrash.ts`, called from `server/src/jobs/taskRedGreen.ts`) only rejects a red
   run when **every** error line is an ENOENT, and only for **absolute** paths. Here the path was
   relative (`../package.json`) and the run also had genuine failures (`parseArgs is not a
   function`, `main` undefined), so the rule returned null and the red was accepted.
2. Once the test is locked, a failure that can never pass is unrecoverable by the worker: every
   retry and the fresh retry hit the same ENOENT, and the ladder fell through to a task question.

A secondary weakness, not the stopper: the job's scenario "CLI interface implementation" checks
that `src/index.ts` contains the text `process.argv`. The scenario reviewer failed it four times
for testing implementation details, yet proposal 1 was approved, and the plan step then added
`process.argv` to the task's file list as if it were a file (`plan_files_added`). In attempt 2 the
worker's `src/index.ts` used a `parseArgs(args)` helper without the literal `process.argv`, so that
scenario failed too. It would likely have been the next blocker after the test path.

## Proposed fix

Code fix (deterministic), in the red gate:

1. In `outsideEnoentOnly` (or a new sibling), resolve a relative ENOENT path against the folder
   bun test runs in (the worktree root) before comparing with the project roots, so
   `../package.json` is recognised as outside the project.
2. Reject the red run when **any** failing test's error is an ENOENT on a path that resolves
   outside the project, not only when every error is. Map the ENOENT to its `(fail)` test name and
   name that test in the rejection reason, e.g. "the test 'package.json contains a start script'
   reads ../package.json, which is outside the project folder; read files by a path from the
   project root (\"package.json\") or from `import.meta.dir`". The red writer then rewrites the
   test before it is locked.
3. Optional safety net: at the green stage, when the only remaining failures in the locked test
   are ENOENT reads outside the project, send the test back to red (the existing red go-back path)
   instead of retrying the worker, since no code change can make it pass.

Add unit tests in the redCrash tests for: a relative `../x` ENOENT with other genuine failures
(rejected), a relative path inside the project (still a valid red), and an absolute outside path
mixed with real failures (rejected).

Follow-up worth a separate look (secondary): a plan "file" that is not a path (`process.argv`)
should not be added to a task's files, and a scenario the reviewer failed on every review for
checking source text should not be approved unchanged.
