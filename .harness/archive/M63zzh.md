## M63zzh — The server corrects two mechanical import mistakes in TypeScript step files before the checks: a named assert import from node:assert becomes the default import, and a Given/When/Then/Before/After call missing from the Cucumber import is added to it

Status: DONE

### Outcome

FR154 (AC152). Fix loop round 1's fix (FR137 step 4). Run 2026-11-08T00-02-22-848Z-yqctm8, diagnosis `.harness/evidence/e2e/2026-11-08T00-02-22-848Z-yqctm8/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 67170a4c used all 4 step-definition attempts; attempts 2 and 3 failed typecheck on `import { assert } from "node:assert/strict"` (TS2724) and a `Given(` call missing from the @cucumber/cucumber import (TS2304), so the step-definition review's feedback on attempt 4 had no attempt left to act on. Signals: none (one subsystem, the server jobs module C16: a new pure correction beside repairStepFileSkeletons in server/src/jobs/outlineRepairs.ts (fixImports ~line 113 already edits the @cucumber/cucumber import line) or in server/src/jobs/stepDefinitions.ts beside dropUnusedImports (~line 213); called from the step-definitions stage of server/src/jobs/jobs.ts after validateStepFiles and with repairNewStepSkeletons (~line 1857-1865), its events pushed beside step_definitions_unused_imports_removed and step_definitions_outline_repairs (~line 1888-1897); tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts (or an outlineRepairs test file) and server/src/http/jobsRedGate.test.ts; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: for TypeScript, `import { assert[, others] } from "node:assert/strict"` (or "node:assert", either quotes, assert anywhere in the list) becomes `import assert from "node:assert/strict";` plus `import { <others> } from "node:assert/strict";` when others were listed; an aliased `assert as x` or an existing default assert import is left. Part 2: for TypeScript, each of Given/When/Then/Before/After called (not as a property like x.Given() and not imported is added to the first `import { ... } from "@cucumber/cucumber"` line, or a new import line is put at the top when there is none. Part 3: each correction is a job event naming file and correction; an unaffected file is byte for byte unchanged; the stored reply is unchanged; the corrections run whether or not the job has new steps (repairNewStepSkeletons returns early only for non-TypeScript). Unchanged: every check, the attempt count, hints, the step-definition review, Python, reply format, runner; no fix for a raw line break inside a regex or for over-narrow regexes. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature f5e285bc, job 67170a4c) are moved aside and the test server is restarted on this code.

Owns: FR154. Traces to: FR154, AC152, FR152, FR67, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzh.md — RECORDED; 4 of 8 files attributed, C16 only, 1 test-only edge (C16 test to C4 createServer), no claim mismatches

### Acceptance Criteria

- [x] **M63zzh-AC1**: A test shows `import { assert } from "node:assert/strict";` becomes `import assert from "node:assert/strict";`, `import { assert, fail } from "node:assert/strict";` becomes the default import plus `import { fail } from "node:assert/strict";`, the same for "node:assert" and single quotes, and an `assert as x` alias or an existing default assert import is left as written (AC152 (a), FR154 (1)).
- [x] **M63zzh-AC2**: A test shows a file importing `{ Before, Then, When }` from "@cucumber/cucumber" and calling `Given(` gains Given in that line, a file calling When( with no @cucumber/cucumber import gets one at the top, and an `x.Given(` property call or an already-imported name adds nothing (AC152 (b), FR154 (2)).
- [x] **M63zzh-AC3**: A test shows a TypeScript file needing neither correction, and a Python file, are left byte for byte, and each correction made is returned as a record naming file and correction (AC152 (c), FR154 (3)).
- [x] **M63zzh-AC4**: Through the job API with a scripted model (as the existing jobsRedGate tests), a reply whose step file has `import { assert } from "node:assert/strict"` and a Given( call missing from its @cucumber/cucumber import is corrected before the files are written and checked: the written file has the default assert import and Given imported, one job event per correction is recorded, and the stored reply is the model's unchanged (AC152 (d), FR154 (1)-(3)).
- [x] **M63zzh-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (stepDefinitions.test.ts, jobsRedGate.test.ts, and any new test file) pass with counts recorded (AC152, FR154 (4)).

### Baseline

988d24329fc50f0aaf00dddb9b9e7f1780c8e7ca on m63zzh-step-file-import-fixes

### Evidence

Tasks:
- T0 — archive M63zzf detail: Cheap (haiku), attempt 1, PASS; 525aa350; .harness/evidence/M63zzh-T0-verifier.log
- T1 — pure correctStepFileImports (server/src/jobs/importCorrections.ts) + 13 unit tests: Cheap (haiku), attempt 1, PASS (13/0, tsc 0, two mutants killed); 35c28bb4; .harness/evidence/M63zzh-T1-verifier.log. Record reconstructed after an interrupted phase from the commit and verifier log; no worker log kept.
- T2 — wiring in jobs.ts step-definitions stage (TypeScript only, after repairNewStepSkeletons; one `step_definitions_import_corrections` event per correction) + job-API test: Mid (sonnet), routed ORDINARY_IMPLEMENTATION. Attempt 3 INTERRUPTED (draft left uncommitted, no return; no rung spent) → fresh Mid attempt 3 resumed the draft, PASS. Red: wiring disabled → AC4 test 0/1 (attempt 1 rejected, job never froze). Verifier: jobsRedGate 23/0, stepDefinitions+importCorrections 88/0, tsc 0; scratch tsc shows the uncorrected reply has exactly TS2724 + TS2304; dae3c477; .harness/evidence/M63zzh-T2-verifier.log

Per criterion:
- M63zzh-AC1: importCorrections.test.ts six "M63zzh-AC1 ..." tests; T1 35c28bb4
- M63zzh-AC2: importCorrections.test.ts five "M63zzh-AC2 ..." tests; T1 35c28bb4
- M63zzh-AC3: importCorrections.test.ts two "M63zzh-AC3 ..." tests; T1 35c28bb4
- M63zzh-AC4: jobsRedGate.test.ts "M63zzh-AC4: wrong assert and missing Given imports ..."; T2 dae3c477
- M63zzh-AC5: `git diff 988d2432 -- '*.test.ts'` has no removed lines; focused tests and typecheck pass (T2 verifier)

### Validation

- Milestone validation for the reviewer (run once): `cd server && bun test src/http/jobsRedGate.test.ts && bun test src/jobs/stepDefinitions.test.ts src/jobs/importCorrections.test.ts && bun run typecheck`; and `git diff 988d2432 -- '*.test.ts'` (no changed or removed expect line). Focused tests only (owner 2026-10-18); no full suite.
- Task verifiers: T1 13/0 + tsc 0; T2 23/0, 88/0, tsc 0.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF, diff 988d2432..e1ae9d68; AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; .harness/evidence/M63zzh-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 1 (FR137 step 4), run 2026-11-08T00-02-22-848Z-yqctm8, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzg T0 did.
- Next after DONE: the same test feature e2e-front-end-screen runs again per routine (5); not by this milestone.
- AC4's one-request assertion counts requests whose format has a files property (only step_definitions has it), not by step name (T2 verifier note).
- milestones.md is still ~3400 lines after T0 archived M63zzf; a larger archiving pass is due (not this milestone's scope).

