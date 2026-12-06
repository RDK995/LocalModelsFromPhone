## M63zze — The app writes each new TypeScript step definition's outline itself (Given/When/Then, {string} for quoted values, special characters escaped, typed parameters) and the step-definitions request asks the model to fill in only the bodies

Status: DONE

### Outcome

FR151 (AC149). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect". Cause: runs 2026-11-07T18-03-48-040Z-ye4s3b, 2026-11-07T19-36-53-905Z-0yexq1 and 2026-11-07T21-49-11-479Z-fi9mfd (their diagnosis.md under `.harness/evidence/e2e/`) — the step-definition writer got the skeleton wrong (And(...) calls, quoted values copied in or stripped instead of {string}, a literal / in a Cucumber expression, steps left out); FR146-FR149 added detection and hints, the owner wants the classes removed mechanically. Split at planning from the owner's outline change (with M63zzf) by the sizing rule (nine criteria together; criterion count 8+). Server jobs module (C16). Signals: none (one subsystem; production file server/src/jobs/stepDefinitions.ts — markedSteps ~line 383-404, stepDefinitionsRequest ~line 745, unmatchedNewSteps / unmatchedStepsReason ~line 418-546 — optionally a new server/src/jobs/stepOutlines.ts; tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 1-2 worker tasks; one outcome). Part 1: a pure, exported outline builder for the new TypeScript steps: keyword Given/When/Then, an And/But step taking the previous step's effective keyword (the step's recorded kind when present, else the step before it, else Given); the expression is the step text with each double-quoted value as {string}, then \, /, ( and { (outside an inserted {string}) escaped with a backslash; numbers stay literal; one typed parameter per {string} (value1: string, ...); the expression as a double-quoted TS string literal (e.g. for `And index.html references "/src/main.tsx"` after a Then: `Then("index.html references {string}", (value1: string) => {` ... `});`); one outline per distinct outline; none for a defined step or a <placeholder> step. Part 2: the TypeScript step-definitions request adds the outlines in a block that says to copy each line unchanged and write only the body; it depends only on the approved steps so the user message is the same on every attempt (jobsRedGate.test.ts ~line 268 compares attempt 1 and 2 and stays unchanged); Python requests unchanged. Part 3: markedSteps shows a new TypeScript step with its effective keyword, as for Python. Part 4: the step-matching failure adds the outline line of each unmatched new TypeScript step. Unchanged: every check, the attempt count, LITERAL_SLASH_HINT / QUOTED_VALUE_HINT / DROPPED_QUOTES_HINT and when they fire, the reply format, Python, the runner. Recon found no existing expect line naming a TypeScript "[new] And" line or an exact request body; if one is found when building, that is a stop for the owner. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left).

Owns: FR151. Traces to: FR151, AC149, FR149, FR146, FR140.

### Architecture

C16

### As-Built

.harness/as-built/M63zze.md — RECORDED: C16 observed, 6 of 10 files attributed, 2 edges (pre-existing context, 0 added); 0 claim mismatches

### Acceptance Criteria

- [x] **M63zze-AC1**: A test shows the outline builder's exact output for named examples: an And step after a Then and a But step after a Given take Then and Given; each double-quoted value becomes {string} with one `value<n>: string` parameter; \, /, ( and { are escaped; numbers stay literal; two steps with the same outline give one; a step already defined or holding a <placeholder> gives none (AC149 (a), FR151 (1)).
- [x] **M63zze-AC2**: A test through the job API with a scripted model (server/src/http/jobsRedGate.test.ts style) shows a TypeScript job's first step_definitions request holds every new step's outline line with the copy-unchanged instruction, attempt 1 and attempt 2 user messages stay identical, and a Python job's request holds no outline block (AC149 (b), FR151 (2)).
- [x] **M63zze-AC3**: A test shows the step-definitions request lists a new TypeScript And or But step with its effective keyword ("[new] Then ...") and a step already defined with its written keyword (AC149 (c), FR151 (3)).
- [x] **M63zze-AC4**: A test shows the step-matching feedback for an unmatched new TypeScript step holds that step's outline line as well as today's text (AC149 (d), FR151 (4)).
- [x] **M63zze-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (stepDefinitions.test.ts; jobsRedGate.test.ts and jobsRedGatePython.test.ts run whole) pass with counts recorded (AC149, FR151 (5)).

### Baseline

ab70fd052853c400212b9a078cba6f6bafba17e3 on m63zze-step-outlines

### Evidence

- T0 Archive M63zz detail — Cheap (haiku), attempt 1, PASS — verifier cmp exit 0; commit 31a4dbd1.
- T1 Step-outline builder (server/src/jobs/stepOutlines.ts) — Mid (sonnet), attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION; stepOutlines.test.ts 10 pass 0 fail, typecheck exit 0; commit 8c8d26f7; `.harness/evidence/M63zze-T1-verifier.log`.
- T2 Outlines wired into stepDefinitions.ts — Mid (sonnet), attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION; commit 705cabe9; `.harness/evidence/M63zze-T2-verifier.log`.
- M63zze-AC1: stepOutlines.test.ts, 10 tests named M63zze-AC1 (the nine named examples, exact strings).
- M63zze-AC2: stepDefinitions.test.ts M63zze-AC2 unit tests; jobsRedGate.test.ts "M63zze-AC2: the first step_definitions request holds the outline..." (intro + `Then("the greeting shouts {string}", (value1: string) => {`, attempt 1 and 2 user messages equal); jobsRedGatePython.test.ts "M63zze-AC2: the Python step_definitions request has no outline block".
- M63zze-AC3: stepDefinitions.test.ts M63zze-AC3 tests (And after Then listed `[new] Then ...`; But after Given `[new] Given ...`; a defined step keeps `And`).
- M63zze-AC4: stepDefinitions.test.ts M63zze-AC4 tests (unmatchedNewSteps `outlines` field; reason holds today's text and the outline line; Python `[]`).
- M63zze-AC5: `git diff ab70fd05` of the three existing test files removes only two import lines (no expect line changed or removed); counts below.

### Validation

`cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/stepOutlines.test.ts && bun test src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGatePython.test.ts && bun run typecheck` — task verifier: 74 pass 0 fail; 21 pass 0 fail; 22 pass 0 fail; tsc exit 0 (`.harness/evidence/M63zze-T2-verifier.log`). For the reviewer to re-run once.

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_MID; diff ab70fd05..ccc725b5). AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran stepDefinitions+stepOutlines 74 pass, jobsRedGate 21 pass, jobsRedGatePython 22 pass, typecheck exit 0 (.harness/evidence/M63zze-review.log); no existing expect line changed (two import lines widened only).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from owner direction in chat. 5 criteria; shape OK (the job API with a scripted model, as M63zr/M63zz); signals none; one outcome. Split from the outline change with M63zzf (9 criteria together).
- Not this milestone: Python outlines (behave keeps quotes around a named field, a different form), outlines for <placeholder> steps, and {int}/{float}.
- Run jobsRedGate.test.ts whole: single tests filtered with -t can time out because they depend on earlier tests in the file.
- T2 worker reports writing the implementation before its tests (red step not observed); the verifier confirmed the tests assert the named behaviour.
- T2 packet AC4 fixture omitted new:false on the first step; the worker set it, matching the stated expected unmatched list (packet wording error, no behaviour change).
- milestones.md is still ~3550 lines after archiving M63zz this run: the archived stubs alone exceed the 400-line target.

