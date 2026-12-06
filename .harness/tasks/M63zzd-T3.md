TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - add one optional field to an interface and drop a typecheck workaround; typecheck and existing tests settle it.

Goal:
T1 (commit c74ca0fb) made the fix-loop driver's diagnose step return `fixKind` but could not add it to the result type, so it used a workaround. Remove the workaround:
1. In /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-driver-core.ts, `export interface DiagnoseResult extends StepResult` (about lines 23-29): add an optional field `fixKind?: "code" | "prompt" | "both" | "none";` with a one-line doc comment `/** Kind of fix the diagnosis proposes (FR150); "none" exactly when fixProposed is false. */`.
2. In /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-driver.ts, `async diagnose(runId)` (about lines 344-366): delete the comment line starting `// fixKind is not yet on DiagnoseResult` and return the object literal directly (`return { finished: true, fixKind: kind, update: ..., fixProposed: ..., realServerBusy: ..., diagnosisPath: ... };`) instead of `const out = {...}; return out;`. Keep the field values and the validation lines above it exactly as they are. If typecheck then complains that `kind` is too wide, narrow it with the existing checks (e.g. type the `kind` const or use `as DiagnoseResult["fixKind"]`) - do not change behaviour.

Relevant Requirements:
FR150 (2): "a finished result carries fixKind". Milestone M63zzd-AC2.

Acceptance Criteria:
- DiagnoseResult declares fixKind; diagnose returns a fresh object literal with fixKind; the workaround comment is gone.
- `bun test scripts/e2e-driver.test.ts` passes (including all 'M63zzd' tests) and `bun run typecheck` is clean.

Relevant Files:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts

Constraints:
- Do not change any test file or any other file. No behaviour change.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch .harness/evidence/e2e/ or other uncommitted files (reports/, research_notes/, server/scripts/e2e-runner-package.test.ts are someone else's).
- Never push; never touch 127.0.0.1:7789 or launchctl; do not start the fix-loop driver.
- One existing timing test ("a session past its (short) time limit is killed and not finished", 300 ms limit) has been seen to flake under load; if it alone fails, re-run the command once and report both runs.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
