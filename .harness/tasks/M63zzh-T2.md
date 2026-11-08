TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - small wiring in the 4500-line jobs.ts step-definitions stage plus a job-API test with a scripted model whose fixture (feature, scenario steps, reply that passes the gates once corrected) has to be built against the existing jobsRedGate.test.ts harness.

Goal:
Wire the existing pure function `correctStepFileImports` (server/src/jobs/importCorrections.ts, committed in 35c28bb4; do not change its behaviour) into the step-definitions stage of server/src/jobs/jobs.ts, so that for TypeScript jobs the step files written and checked are the import-corrected ones, with one job event per correction, and prove it through the job API in server/src/http/jobsRedGate.test.ts. Built Red -> Green -> Refactor (write the API test first and see it fail).

Wiring (as M63zzf's skeleton repair is wired):
- In jobs.ts around line 1857-1865, inside `if ("files" in checked) { ... }`, right after `const repaired = repairNewStepSkeletons(...)`: when `language === "typescript"`, run `correctStepFileImports(repaired.files)` and use its `files` as `files`; keep its `corrections` in a new `let importCorrections: ImportCorrection[] = [];` declared beside `let outlineRepairs: OutlineRepair[] = [];` (~line 1742, reset per attempt exactly as outlineRepairs is). Python: not called, nothing changes. It runs whether or not the job has new steps.
- Beside the `step_definitions_outline_repairs` event loop (~line 1895-1897), push one event per correction: `job.events.push({ at, kind: "step_definitions_import_corrections", detail: \`attempt ${attempt}: ${c.file}: ${c.kind} (${c.detail})\` });`.
- The stored reply (model_calls[].reply, replyText, previousReply) stays the model's text, unchanged. No check, the attempt count, hints, the step-definition review, prompts or the reply format change.
- If you find that validateStepFiles (which runs before this point) itself rejects a reply because of these import mistakes, so the correction could never take effect there, STOP and report it under Unresolved Issues rather than moving or changing any check.

Relevant Requirements:
FR154 (1)-(4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2060-2087; AC152 (d) lines 3284-3293.

Acceptance Criteria:
- M63zzh-AC4 (a new `it("M63zzh-AC4: ...")` in server/src/http/jobsRedGate.test.ts, following the M63zzf-AC3 test at ~line 600 and its fixtures `shoutAnd`/`andReply`/`approved`/`waitForFrozen`/`gateEvents`, ~line 169-185 and 600-618): through the job API with a scripted model, a TypeScript step-definitions reply whose step file starts `import { assert } from "node:assert/strict";` and whose `@cucumber/cucumber` import line omits `Given` while the file calls `Given(` (for a new Given step of the approved scenario, so the step must be defined in this file and is not a library step) is corrected before the files are written and checked. Assert: the written file on disk (readFileSync under job.worktree.path) contains `import assert from "node:assert/strict";` and not `import { assert }`, and its @cucumber/cucumber import line contains `Given`; exactly one `step_definitions_import_corrections` event whose detail contains the file path and `assert_default_import`, and exactly one whose detail contains the file path and `cucumber_import_added` (two events total); only one step_definitions request was used (attempt 1 passes the step-file checks: no `step_file_checks` event with "failed"); and the last step_definitions model call's stored `reply` still contains `import { assert } from "node:assert/strict"` (unchanged). The reply must otherwise be valid so that, without the wiring, attempt 1 fails the step-file typecheck (confirm the Red run shows that).
- No existing expect line anywhere is changed or removed (additions only in jobsRedGate.test.ts); existing tests in jobsRedGate.test.ts, stepDefinitions.test.ts and importCorrections.test.ts still pass; `bun run typecheck` exit 0.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (lines ~1735-1900; imports at ~27-29)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/importCorrections.ts (read only)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/stepDefinitions.ts (repairNewStepSkeletons ~line 399, validateStepFiles; read only)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsRedGate.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedGate.test.ts (additions only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change any existing assertion (a needed change to one is a stop: report it as BLOCKED).
- Tests: only the commands below, foreground, once each as needed; never the full suite; no shell polling loops (no while/until/sleep-and-check).
- Never touch the owner's server 127.0.0.1:7789, never launchctl, never restart com.harness.server. Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch .harness/ except writing your log to .harness/evidence/M63zzh-T2-worker.log. Never copy tokens anywhere.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGate.test.ts && bun test src/jobs/stepDefinitions.test.ts src/jobs/importCorrections.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
