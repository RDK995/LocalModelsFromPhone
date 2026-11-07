# M63zw implementation phase (2026-11-07, driver build session)

Branch m63zw-step-command-example, baseline 7173e63e0940dea94504f8e69e2d590388ba0009 (branched from m63zr-slash-step-check, where M63zw was planned).
Note: the implement skill (/harness:implement) was not installed in this session; the phase followed the pattern of M63zr (baseline, task packet, red-green, focused tests, REVIEW). One task, T1, done in the session itself.

## Change
server/src/jobs/stepDefinitions.ts:
- New exported constants TYPESCRIPT_COMMAND_EXAMPLE (static `import { spawnSync } from "node:child_process";`, `kept` reset in Before, one `spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" })`, `kept = { exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr }`, Then asserts `kept.exitCode`), PYTHON_COMMAND_EXAMPLE (`subprocess.run([...], capture_output=True, text=True, check=False)`, return code and output on context), GIVEN_NO_SOURCE_FILES (FR143 (3) sentence).
- notWrittenYet(): TypeScript branch adds the command-running rule + example after the dynamic-import example, with "Never use require(...)" and "Give every callback parameter a type"; Python branch adds the subprocess.run rule + example after the importlib example; both languages append GIVEN_NO_SOURCE_FILES after NOT_WRITTEN_YET. The first rule, its example, file checks, step-matching check, red gate, 4 attempts and FR131 send-back unchanged.

## Red
`bun test src/jobs/stepDefinitions.test.ts` with the new describe "stepDefinitionsRequest command-running rule (M63zw, FR143)" before the fix: 0 pass, 1 fail, 1 error (SyntaxError: export 'GIVEN_NO_SOURCE_FILES' not found).

## Green
- `bun test src/jobs/stepDefinitions.test.ts`: 40 pass, 0 fail, 111 expect() calls.
- Focused set `bun test src/jobs/stepDefinitions.test.ts src/jobs/stepTraps.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts`: 119 pass, 0 fail, 666 expect() calls, 7 files (195.84s).
- `cd server && bun run typecheck` (tsc --noEmit): exit 0.

## AC3: the examples pass the project file checks (recorded command)
Kits copied to /tmp/m63zw-ac3.ECeV/{ts,py}; the exported constants written out by a one-off bun script as features/steps/build.steps.ts and features/steps/build_steps.py.
- TypeScript (kits/typescript copy, `bun install`): `bun run typecheck` (tsc --noEmit, strict) exit 0; `bun run lint` (biome) "Checked 1 file ... No fixes applied", exit 0.
- Negative control, same project: a step file with `const { exec } = require("node:child_process"); exec("x", (error, stdout) => ...)` gives `TS7006: Parameter 'error' implicitly has an 'any' type` and the same for 'stdout' (the run's failure), so tsc does check features/steps. File removed afterwards.
- Python (kits/python copy, `uv sync`): `uv run pyright` (strict per pyproject) "0 errors, 0 warnings, 0 informations", exit 0; `uv run ruff check .` "All checks passed!".
- Unit test "M63zw-AC3 (part)": findStepTraps reports no trap on either example.

## AC4: existing test assertions
`git diff -U0 7173e63e -- '*.test.ts' | grep '^-' | grep -v '^---' | wc -l` = 1: the import line of stepDefinitions.test.ts (names added). No expect line changed; new tests added in a new describe.

## Criteria map
- AC1: stepDefinitions.test.ts "M63zw-AC1: the TypeScript request holds the command-running rule and example, the no-require rule, and still the dynamic-import example".
- AC2: "M63zw-AC2: the Python request holds the subprocess.run example and still the dynamic-lookup example"; "M63zw-AC2: both requests say Given steps must not create or write the project's source files".
- AC3: the recorded commands above; "M63zw-AC3 (part)".
- AC4: this file.

The owner's real server (127.0.0.1:7789) was not contacted. Nothing pushed; main untouched.
