TASK M63zzzzzc-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure detectors and table rows with a stated interface and unit-test oracle; no lifecycle change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzc-rules.txt first and follow it exactly.

Goal:
Add to the red-stage rules table (server/src/jobs/redRules.ts) the pure pieces of FR223's red-test dispute: a same-failure comparison and four fixed dispute rules that each prove a locked red test cannot pass, as rows of the table, with unit tests. No wiring into jobs.ts (task T2 does that).

Relevant Requirements:
- FR223 (.harness/requirements.md lines 4555-4565), AC222 (6396-6399); .harness/milestones.md "## M63zzzzzc" Outcome and AC1-AC3. FR222 (the one red-stage rules table) 4550-4554.

Design (follow this interface; names may change only if a clash forces it, and then say so):
In server/src/jobs/redRules.ts (or a detector module server/src/jobs/redDispute.ts referenced by the rows, following how existing rows reference detector modules via `module`):

1. Row `dispute-same-failure` (decision "warn" or the closest existing decision that means "opens a dispute"; explain your choice in a comment):
   `export function failureSignature(output: string): string | null` — the first failing assertion or error of a test run's output, normalised so two runs of the same failure compare equal: strip ANSI colour codes, durations/timings (e.g. "[1.23ms]"), absolute paths (to their project-relative tail), and line:column numbers; return null when no failing assertion or error line is found. Recognise bun:test output (look at how existing red*.ts detectors read failure output, e.g. redCrash.ts, onlyFailingFile in jobs.ts) and jest/vitest-style "Expected/Received" and Python pytest "AssertionError"/"E   " lines where easy.
   `export function sameDisputedFailure(a: string, b: string): boolean` — true only when both signatures are non-null and equal.
   Its reason builder: a plain sentence naming the task number, the test file and the signature, e.g. `task ${n}: green attempts ${a} and ${b} failed the same way against the locked test ${testFile}: ${signature}`.

2. `export interface DisputeInput { testFile: string; testContent: string; projectRoot: string; jobFiles: readonly string[]; output: string; otherLockedTests: readonly { path: string; content: string }[] }`
   (`jobFiles`: every file any task of the job may create or change, i.e. the union of the plan tasks' files; `projectRoot`: the job worktree; `output`: the latest failing green run's output; `otherLockedTests`: the job's other protected tests' contents.)
   `export function decideDispute(input: DisputeInput): { rule: string; reason: string } | null` — tries these rows in this order and returns the first that fires (rule = row id, reason = the row's built plain reason), or null when none decides:
   a. `dispute-reads-outside` — the test reads a file outside the project: an absolute path not under projectRoot, a `~/` path, or a relative path that resolves outside projectRoot (e.g. `../../x`), used in a file read/import/require/open call. Reuse the existing outside-read detector (search redOutsideRead / outside read in server/src/jobs/) if one fits; do not change its existing behaviour.
   b. `dispute-needs-missing-file` — the test imports or reads a project-relative file that does not exist under projectRoot and is not in jobFiles (no task of the job may create it). Compare paths the way existing rows do (pathKey). Bare package imports (no ./, ../ or /) never fire this rule.
   c. `dispute-crash-before-assertion` — the output shows the test file failed before any assertion ran (load/syntax/reference error, "0 pass" with an error, an unhandled error outside a test), AND the error originates in the test file's own code — never when the error is a missing or broken module/file that is in jobFiles (that is the worker's job to build). Reuse redCrash.ts detection where it fits.
   d. `dispute-contradicts-locked-check` — the test and one of otherLockedTests assert different literal values for the same subject: both contain `expect(<expr>).toBe|toEqual|toStrictEqual(<literal>)` with the same whitespace-normalised `<expr>` and different literal (string, number, boolean, null). Name both files and the expression in the reason.
   Each row gets its `detects` text and a plain `reason` builder, like the existing rows. Also give each of the four a `feedback` builder: the sentence the red stage is told when it rewrites the test, e.g. "The locked test <file> was found wrong (<rule>): <reason>. Write a new red test for the same scenario that avoids this."

Acceptance Criteria:
- The five rows exist in RED_RULES with the shape of existing rows; existing rows unchanged (order: put the dispute rows where your comment says the dispute step runs, i.e. after the green-stage rows / at the end).
- New unit tests in a new file server/src/jobs/redDispute.test.ts: failureSignature equal for the same failure with different timings/paths/line numbers, different for different assertions, null for passing output; for each of the four rules one firing case and one near-miss non-firing case (b: a missing file that IS in jobFiles does not fire, a bare package import does not fire; c: a missing module in jobFiles does not fire); decideDispute returns null when none fire.
- You may add new test() blocks to redRules.test.ts (e.g. the row ids exist); do not edit its existing expect lines. If an existing redRules.test.ts assertion pins the row count or order and fails, STOP and return BLOCKED naming it.
- Typecheck passes.

Relevant Files:
- server/src/jobs/redRules.ts (row shape lines 39-53, table 835-870), redRules.test.ts, redCrash.ts, the outside-read detector, server/src/jobs/jobs.ts (read only: onlyFailingFile, how green output is captured)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/redDispute.ts (new, optional)
- server/src/jobs/redDispute.test.ts (new)
- server/src/jobs/redRules.test.ts (new test() blocks only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Pure functions only (decideDispute may read the filesystem only to check whether a file exists under projectRoot).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redDispute.test.ts src/jobs/redRules.test.ts
then, as its own call: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (the rows added: id | module | decision; the exported names and signatures)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
