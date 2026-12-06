TASK M63zzzzzzc-T1 — off-limits files, failure-to-file mapping and the blocked decision (pure module + unit tests)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new pure module with stated inputs/outputs; output parsing needs care but has a clear unit-test oracle; no lifecycle wiring (that is T2/T3).

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzc-rules.txt and follow it exactly.

Goal:
A new module server/src/jobs/offLimits.ts (pure, no I/O except optional path normalisation; never throws) that, given one check run's output and a task's context, says which file each failure points at and whether the task is BLOCKED (every failure points at an off-limits file, none at a file the task may change). Nothing calls it yet; T2 wires it into jobs.ts.

Decisions (taken by the orchestrator; implement them, do not re-decide):
1. Off-limits (FR243 (1)). Input shape (names may be adjusted to fit repo style, keep the meaning):
   `interface OffLimitsContext { lockedRedTest?: string; lockedChecks: readonly string[]; jobFiles: readonly string[]; serverFiles: readonly string[]; }`
   `isOffLimits(path, ctx): boolean` is true when the project-relative path is the locked red test, one of lockedChecks, one of serverFiles (set-up, preload e.g. test/happydom.ts, kit files, FR241 server files), or NOT in jobFiles (e.g. tsconfig.json, package.json, bunfig.toml, anything under node_modules). Off-limits wins over jobFiles membership (the locked red test is usually also a job file). Paths are compared after normalising: strip a leading "./", make absolute paths relative to an optional projectRoot, use forward slashes.
2. Mapping (FR243 (2)). `failurePointers(output: string, opts?: { projectRoot?: string }): FailurePointer[]` with `FailurePointer = { file: string | null; kind: "type" | "syntax" | "import" | "crash" | "assertion" | "lint" | "unknown"; text: string }`. Recognise at least:
   - tsc: `path(line,col): error TSxxxx: ...` and `path:line:col - error TSxxxx: ...`; a tsc error with no path (e.g. `error TS5023: Unknown compiler option` printed without a file) → file null, unless the message itself names tsconfig.json → file "tsconfig.json".
   - bun test: the failing test file (bun prints the test file path as a header line `path/to/x.test.ts:` before its failures) and stack frames `at ... (/abs/or/rel/path:line:col)`; an assertion mismatch (`expect(received).toXxx(expected)` with Expected/Received lines) → kind "assertion", file = the failing test file; a load/import/syntax error (`Cannot find module`, `SyntaxError`, `error: ... Unexpected`, module not found) or an uncaught crash → kind import/syntax/crash, file = the file the first stack frame or error line names that is not inside node_modules if one exists, else the first named file; a crash located in a preload (e.g. test/happydom.ts) points at the preload.
   - lint (eslint/biome style `path:line:col` or a path header line followed by indented problems) → kind "lint", file = that path.
   - one pointer per distinct failure; an output with no recognisable failure → [].
   Read server/src/jobs/redDispute.ts (failureSignature :38, crashBeforeAssertion :161) and reuse its parsing helpers where they fit rather than duplicating. Build test fixtures from REAL output where available: grep .harness/evidence/e2e/**/jobs/** and server/fixtures/red-tests/ for actual tsc (`error TS`) and bun test failure text (Runs 78, 81, 86-88 hit exactly these cases) and copy representative snippets into the test file as string constants.
3. Decision. `blockDecision(input: { output: string; ctx: OffLimitsContext; attemptEnd?: boolean; projectRoot?: string }): { blocked: boolean; files: string[]; pointers: FailurePointer[]; reason: string }`:
   - no pointers → not blocked;
   - any pointer with file null → not blocked (a failure that points at no file does not make a block);
   - any pointer at a changeable (not off-limits) file → not blocked;
   - an "assertion" pointer at the locked red test: during an attempt (attemptEnd false/absent) it points at the code under test → not blocked (ordinary red-green); when attemptEnd is true (a green attempt has ENDED with the locked red test still failing on an assertion mismatch; owner 2026-11-16 "Use it more widely") it counts as pointing at the locked test (off-limits);
   - otherwise (every pointer at an off-limits file) → blocked, `files` = the distinct off-limits files, `reason` one plain line naming them.

Relevant Requirements:
FR243 (1), (2); AC242. Milestone criterion M63zzzzzzc-AC1 (verbatim):
"Mapping: unit tests show blocked for a tsc error located in the locked red test, a type error located only in tsconfig.json, and an error located in a server-written file (e.g. test/happydom.ts); not blocked when any failure points at a file the task may change, when a failure points at no file, and for a plain assertion mismatch in the locked test during an attempt; blocked when a green attempt ends with the locked test still failing on an assertion mismatch (owner 2026-11-16 "Use it more widely") (AC242, FR243 (1), (2))."

Acceptance Criteria (tests you add, new file server/src/jobs/offLimits.test.ts):
- blocked: tsc error located in the locked red test (e.g. src/App.test.tsx(4,7): error TS2345 ...), files = [that test];
- blocked: type error located only in tsconfig.json;
- blocked: crash/error located in a server-written file (test/happydom.ts in serverFiles);
- not blocked: same output plus one failure in a job file the task may change;
- not blocked: a failure that points at no file;
- not blocked: a plain assertion mismatch in the locked red test with attemptEnd false;
- blocked: the same assertion mismatch with attemptEnd true;
- isOffLimits table: locked test, lockedChecks entry, serverFiles entry, tsconfig.json/package.json/bunfig.toml not in jobFiles, node_modules path → true; a job file → false; absolute path under projectRoot normalised;
- failurePointers parses each recognised format (tsc both forms, bun assertion, bun import error, lint) and returns [] for passing output.
- Red first: write the tests, run them, see them fail (module missing), then implement. Record red-run counts in your return.

Relevant Files:
- server/src/jobs/redDispute.ts, server/src/jobs/redRules.ts (read; reuse helpers; do not change behaviour)
- server/src/jobs/reactTsconfig.ts (typecheckAsksForDom :103 — example of tsc output parsing)
- .harness/evidence/e2e/ run folders and server/fixtures/red-tests/ (real outputs, read only)

Files Allowed To Change:
- server/src/jobs/offLimits.ts (new)
- server/src/jobs/offLimits.test.ts (new)

Constraints:
- Follow existing patterns (TypeScript, bun:test); short comments citing FR243; no dependency.
- Do not change any other file; do not weaken tests.
- No prompt or schema change; no model call.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/offLimits.test.ts src/jobs/redDispute.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (exported API with signatures, formats recognised, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
