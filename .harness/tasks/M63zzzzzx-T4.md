TASK M63zzzzzx-T4  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: check-only task; run stated commands and diffs, no code change)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzx-rules.txt (session rules; follow exactly).

Goal: evidence for M63zzzzzx-AC4. No file changes except the evidence log .harness/evidence/M63zzzzzx-T4-validation.log.
1. From Baseline d6b6c8ec to HEAD (branch m63zzzzzx-tsconfig-dom): list changed files (`git diff --name-status d6b6c8ec HEAD -- server`).
   For every changed test file that EXISTED at d6b6c8ec, show removed/changed lines containing `expect` (`git diff d6b6c8ec HEAD -- <file> | grep '^-' | grep expect`); must be none.
2. Confirm no prompt or schema file changed: list any changed file under server/ whose path or name contains prompt, schema, or Prompt/Schema, and grep the
   diff of server/src/jobs/jobs.ts for changed lines inside prompt text constants (report what you find verbatim; must be none).
3. Run each milestone validation command, each its own foreground call, recording command, pass/fail counts and exit status:
   - cd server && bun test src/jobs/reactTsconfig.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/interactionDeps.test.ts src/jobs/tsconfigDom.test.ts
   - cd server && bun test src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts src/http/jobsPlanJobWideChecks.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsGuards.test.ts
   - cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsRedBareName.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsJestDomTypes.test.ts
   - cd server && bun test src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts
   - cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
   - cd server && bun run typecheck

Files Allowed To Change:
- .harness/evidence/M63zzzzzx-T4-validation.log (new)

Tests: the six commands above.

Return: Command, Exit Status, counts per command, expect-line diff result, prompt/schema result, Result (PASS/FAIL).
