TASK M63zr-T1 — the step-matching check reads a slash-only TypeScript expression's `/` literally; the unmatched message adds FR140 (2)'s sentence

Routing: done by the build session itself (orchestrator, opus), reason_code ORDINARY_IMPLEMENTATION, detail "two production files, two test files, exact behaviour stated by FR140; one driver build session, no worker sub-session".

Goal: FR140 (1)-(3), AC138 test part.

Acceptance Criteria: M63zr-AC1..AC4 (.harness/milestones.md).

Design:
- server/src/jobs/stepDefinitions.ts unmatchedNewSteps: per new line and per definition, when patternUnmodelled skips the expression only because of `/` (slashOnlyUnmodelled: TypeScript, holds `/`, and patternUnmodelled is false once every `/` is read as a space), the expression is read with `/` literal (patternRegex). If that reading fits the line, the definition does not match that line (Cucumber's "or" cannot hold a slash); otherwise it still counts as matching (as today). A line reported unmatched where at least one definition was rejected for this reason is listed in the new return field `literalSlash`.
- LITERAL_SLASH_HINT (exported): FR140 (2)'s sentence verbatim.
- server/src/jobs/jobs.ts: the "Unmatched feature steps" message adds LITERAL_SLASH_HINT on its own line before "Write an expression that matches..." when match.literalSlash is non-empty. Nothing else in the message changes.
- patternUnmodelled (scenarios.ts) unchanged; Python, `\` and `( )` paths unchanged.

Files changed: server/src/jobs/stepDefinitions.ts, server/src/jobs/jobs.ts, server/src/jobs/stepDefinitions.test.ts (new describe), server/src/http/jobsRedGate.test.ts (two new tests and fixtures).

Tests:
cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/scenarios.test.ts src/http/jobsRedGate.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck
