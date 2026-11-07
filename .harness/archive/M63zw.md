## M63zw — The step-definitions request shows the model how a step runs a project command with a typed import and never `require`, and says Given steps must not write the project's source files

Status: DONE

### Outcome

FR143 (AC141 test part). Fix loop round 4's fix (FR137 step 4; taken under FR137's standing OK, owner 2026-11-06: "Fully on its own (Recommended)"; no question asked; diagnosis `.harness/evidence/e2e/2026-11-07T14-14-05-354Z-25uzzn/diagnosis.md`, its proposed fix). App code, prompt only. Signals: none (one subsystem, the server jobs module C16: notWrittenYet() and the TYPESCRIPT_EXAMPLE / PYTHON_EXAMPLE constants in server/src/jobs/stepDefinitions.ts around lines 466-552, plus server/src/jobs/stepDefinitions.test.ts; 1 production file and one test file; 1 worker task; one outcome). The TypeScript branch of notWrittenYet() adds a second rule with a short example for a When step that runs a project command: `import { spawnSync } from "node:child_process";` at the top, the command run once with `spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" })`, `{ exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr }` kept in a variable reset in the Before hook, and the Then step asserting on what was kept; it says never use `require(...)` (strict tsc treats it as untyped) and give every callback parameter a type. The Python branch adds the matching rule and example (`subprocess.run([...], capture_output=True, text=True)`, return code and output kept on context; the example must itself pass strict pyright). Both branches add one sentence: Given steps must not create or write the project's source files (for example `src/...` or `index.html`); the code is written later, and a Given that writes it stops the scenario from failing on a Then. The first rule and its dynamic-import example, the file checks, the step-matching check, the red gate, the 4 attempts and FR131's send-back are unchanged. No existing test's assertions may change (FR137 as amended stops for that): existing tests in server/src/jobs/stepDefinitions.test.ts and any jobs test checking the request text use toContain, checked at task planning; new tests are added beside them. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite per milestone. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) as Run 5 (Round 4) follows per routine (5), after this run's leftovers (feature 6ed38d9e, job a90c3bc7) are moved aside and the test server is restarted on this code.

Owns: FR143. Traces to: FR143, AC141, FR137, M51c.

### Architecture

C16

### As-Built

.harness/as-built/M63zw.md: RECORDED, C16 observed (stepDefinitions.ts and its test), edges inside C16 only, 0 claim mismatches.

### Acceptance Criteria

- [x] **M63zw-AC1**: Unit tests of stepDefinitionsRequest show the TypeScript request holds the command-running rule and example (a static `import { spawnSync } from "node:child_process"` and one `spawnSync(...)` run whose exit code and output are kept for the Then step), the rule never to use `require(...)` and to give every callback parameter a type, and the first rule's dynamic-import example still there (AC141, FR143 (1), (4)).
- [x] **M63zw-AC2**: Unit tests show the Python request holds the `subprocess.run` example with `capture_output=True, text=True` and the dynamic-lookup example still there, and both the TypeScript and Python requests hold the sentence that Given steps must not create or write the project's source files (AC141, FR143 (2), (3)).
- [x] **M63zw-AC3**: The new TypeScript command-running example passes strict tsc and the new Python example passes strict pyright when written out as a step file (checked by a test or recorded command), so the example the model copies is itself accepted by the file checks (AC141, FR143 (1), (2)).
- [x] **M63zw-AC4**: No existing test's assertions changed (git diff of existing test files shows no changed expect lines); server typecheck and the milestone's focused tests pass with counts recorded (AC141, FR137 as amended).

### Baseline

7173e63e0940dea94504f8e69e2d590388ba0009 on m63zw-step-command-example (branched from m63zr-slash-step-check; others' uncommitted driver logs and e2e evidence and the owner's untracked files left alone and not committed)

### Evidence

Phase 1 (implementation), 2026-11-07, run by the FR141 driver's build session. /harness:implement was not installed in that session, so the session followed M63zr's pattern itself (baseline, task packet, red-green, focused tests, REVIEW); one task, T1 (.harness/tasks/M63zw-T1.md), done in the session. notWrittenYet() now adds a command-running rule and example per language (TYPESCRIPT_COMMAND_EXAMPLE with a static spawnSync import, never require, typed callback parameters; PYTHON_COMMAND_EXAMPLE with subprocess.run capture_output=True, text=True) and GIVEN_NO_SOURCE_FILES for both. Red: new describe failed to load before the fix. Green: stepDefinitions.test.ts 40 pass; focused 7 files 119 pass 0 fail; typecheck exit 0. AC3: both examples written out in kit copies pass strict tsc + biome and strict pyright + ruff; a require() control reproduces TS7006. 1 removed test line (import line only, no expect). Detail: .harness/evidence/M63zw/implementation.md.

### Validation

Reviewer re-ran (cycle 1): `cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/stepTraps.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsRedGate.test.ts` 82 pass 0 fail (exit 0); `bun test src/http/jobsRedGatePython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts` 37 pass 0 fail (exit 0); `bun run typecheck` exit 0. AC3 re-checked in fresh kit copies: strict tsc exit 0, biome lint exit 0, strict pyright 0 errors, ruff pass. Log: .harness/evidence/M63zw-review.log. Full suite not run (owner 2026-10-18).

### Review

Cycle 1: PASS (tier Top, model opus; T1 accepted at Strong/opus; diff 7173e63e..c0938a80). AC1-AC4 PASS; findings 0 blocker / 0 important / 0 optional (.harness/reviews/M63zw-cycle1.md). Noted, not a finding: biome's formatter would re-indent the TS example, but the server's file checks run `biome format --write` before lint, as for the existing example.

### Review Cycles

1

### Follow-ups

- Planned 2026-11-07 by the FR141 driver's plan-fix session from run 2026-11-07T14-14-05-354Z-25uzzn's diagnosis (fix loop round 4) under FR137's standing OK (requirements FR143/AC141). 4 criteria; shape OK; signals none; one outcome, not split.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature 6ed38d9e, job a90c3bc7); test server started on HEAD; re-run feature (a) live.
- Diagnosis side issue (FR143 (3)): Given steps in the failed run wrote src/main.tsx and index.html themselves; the new sentence addresses it in the prompt only, with no new check.

