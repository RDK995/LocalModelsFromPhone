TASK M63zw-T1 — the step-definitions request shows how a step runs a project command (typed import, never require) and says Given steps must not write the project's source files

Routing: done by the build session itself (orchestrator, opus), reason_code ORDINARY_IMPLEMENTATION, detail "one production file, one test file, prompt text only, exact wording stated by FR143; one driver build session, no worker sub-session".

Goal: FR143 (1)-(4), AC141 test part.

Acceptance Criteria: M63zw-AC1..AC4 (.harness/milestones.md).

Design:
- server/src/jobs/stepDefinitions.ts: exported TYPESCRIPT_COMMAND_EXAMPLE, PYTHON_COMMAND_EXAMPLE, GIVEN_NO_SOURCE_FILES; notWrittenYet() adds the command-running rule and example after each language's existing example (TypeScript also: never use require(...), give every callback parameter a type) and appends GIVEN_NO_SOURCE_FILES to NOT_WRITTEN_YET for both languages.
- Checked at task planning: existing request-text tests (jobsStepGuidance, jobsRedGatePython M51c-AC1, jobsRedGate) use toContain / not.toContain; the new text holds none of their not.toContain strings ("tsc" absent from the Python request; no `import { Then, When } from "@cucumber/cucumber";`).

Files changed: server/src/jobs/stepDefinitions.ts, server/src/jobs/stepDefinitions.test.ts (new describe, import line).

Tests:
cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/stepTraps.test.ts src/http/jobsStepGuidance.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts && bun run typecheck
AC3: kits copied to a temp dir, examples written as step files, tsc/biome and pyright/ruff run (see .harness/evidence/M63zw/implementation.md).
