## M63zzf — The server corrects the step-definition skeleton against the outlines before the checks: And/But calls get the effective keyword, and (with the owner's OK) copied or dropped quotes and unescaped characters get the outline's expression

Status: DONE

### Outcome

FR152 (AC150). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect". The mechanical half of the outline change, split at planning from M63zze by the sizing rule. Needs M63zze's outlines. Server jobs module (C16). Signals: none (one subsystem; production files server/src/jobs/stepDefinitions.ts (or the outline module M63zze adds) and server/src/jobs/jobs.ts step-definitions stage, between validateStepFiles (~line 1855) and the file writes before tidyAndCheckStepFiles (~line 1890-1902); tests in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 2 worker tasks; one outcome). Part 1: before the files are written and checked, for TypeScript, an And(/But( call is rewritten to the effective keyword of the new step its expression matches, else the nearest earlier Given/When/Then call's keyword in the file, else Given, and the @cucumber/cucumber import gains it and drops And/But. Part 2: a call whose first argument is a new step's text with its quotes copied in (escaped or not), the text with its double quotes removed, or the outline expression without its escapes, gets the outline expression; an empty parameter list gets the outline's typed parameters; a non-fitting one is left and today's checks decide. Part 3: each correction is a job event step_definitions_outline_repairs (file, step, kind); the stored and resent reply is unchanged; a file needing no correction is byte-identical; the existing step-matching check (M51za, FR146) runs unchanged as the presence check. Unchanged: every check, the attempt count, the hints and when they fire, Python, the reply format, the runner. STOP FOR THE OWNER before part 2 is built: server/src/http/jobsRedGate.test.ts "M63zr-AC3" (~line 313, fixture slashCopied: a When with copied escaped quotes and a slash, empty parameters) and "M63zz-AC2" (~line 326, twoSlashCopied), and any other existing test found that feeds such a reply, check that the step-matching feedback fires on attempt 1 (checks.length 1, LITERAL_SLASH_HINT); with part 2 attempt 1 passes, so those expect lines would have to change. Ask the owner: allow those test changes, or leave part 2 out and build part 1 and 3 only (AC2 then recorded as dropped by the owner's decision). Part 1 alone changes no existing expect line (no existing test feeds And( or But(). Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left). OWNER OK RECORDED 2026-11-07 (FR152): part (2) is IN scope; the expect lines of jobsRedGate.test.ts "M63zr-AC3" and "M63zz-AC2" may change to expect the correction instead of the attempt-1 feedback: "Yes, auto-correct (Recommended)". Any other changed existing expect line is still a stop.

Owns: FR152. Traces to: FR152, AC150, FR151, FR149, FR146.

### Architecture

C16

### As-Built

.harness/as-built/M63zzf.md — RECORDED; 1 claim mismatch: C9 file server/scripts/e2e-runner-package.test.ts observed, but it is uncommitted work outside this milestone's commits (not part of M63zzf).

### Acceptance Criteria

- [x] **M63zzf-AC1**: A test shows a written And( or But( call is rewritten to the effective keyword of the new step it defines (else the nearest earlier call's keyword, else Given), the @cucumber/cucumber import gains that name and drops And/But, and a file needing no correction is returned byte for byte (AC150 (a), FR152 (1), (3)).
- [x] **M63zzf-AC2**: (Only if the owner allows FR152 (2) and its named test changes.) A test shows a call whose expression is a new step's text with quotes copied in (escaped or not), with quotes removed, or the outline expression without escapes, gets the outline's expression; an empty parameter list gets the typed parameters; a non-fitting parameter list is left as written (AC150 (b), FR152 (2)).
- [x] **M63zzf-AC3**: A test through the job API with a scripted model shows a reply using And( passes the step-file checks and step matching on attempt 1 and reaches the red gate, with a step_definitions_outline_repairs event naming the file and step, and the reply stored unchanged (AC150 (c), FR152 (1), (3)).
- [x] **M63zzf-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line other than those the owner allowed under FR152 (4), named in Evidence; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (stepDefinitions.test.ts; jobsRedGate.test.ts and jobsRedGatePython.test.ts run whole) pass with counts recorded (AC150, FR152 (4)).

### Baseline

90d74eb2bc8a6d0b487ff30555b9731343d5af4e on m63zzf-skeleton-repairs

### Evidence

- T0 — archive M63zza detail        Cheap, attempt 1, PASS (c3be5cbb; cmp exit 0; .harness/evidence/M63zzf-T0-verifier.log)
- T1 — pure TS skeleton corrector (server/src/jobs/outlineRepairs.ts)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (40ecd247; stepDefinitions.test.ts 75/0, tsc 0; .harness/evidence/M63zzf-T1-verifier.log)
- T2 — wiring into jobs.ts step-definitions stage, step_definitions_outline_repairs events, job-API test, owner-allowed test updates   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (5cbc78a2; .harness/evidence/M63zzf-T2-verifier.log)
- M63zzf-AC1: stepDefinitions.test.ts, 4 tests named M63zzf-AC1 (T1 40ecd247).
- M63zzf-AC2: stepDefinitions.test.ts, 7 tests named M63zzf-AC2 (T1 40ecd247); in scope by owner OK 2026-11-07 "Yes, auto-correct (Recommended)".
- M63zzf-AC3: jobsRedGate.test.ts test "M63zzf-AC3" (~line 600): one step_definitions request, no step_match_check, gate "attempt 1: passed", and_but_keyword repair event naming features/steps/loud.steps.ts and the step, on-disk file has Then( and no And(, stored reply still has And( (T2 5cbc78a2).
- M63zzf-AC4: removed/changed existing expect lines since Baseline are only inside the owner-allowed jobsRedGate.test.ts blocks "M63zr-AC3" (now: copied_quotes + parameters repair events, no step_match_check, 1 request, attempt 1 passed) and "M63zz-AC2" (now: copied_quotes repair events for both steps, no step_match_check, attempt 1 fails the red gate because the corrected Then body passes, attempt 2 passes); jobsRedGatePython.test.ts unchanged; stepDefinitions.test.ts additions only. Scan: no other existing fixture feeds And(/But( or copied-quote literals.

### Validation

- `cd server && bun test src/jobs/stepDefinitions.test.ts && bun test src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGatePython.test.ts && bun run typecheck` — PASS (task verifier, T2): 75/0, 22/0, 22/0, tsc exit 0; .harness/evidence/M63zzf-T2-verifier.log

### Review

- Cycle 1 (2026-11-07): PASS — tier Mid, reviewer sonnet (reason ORDINARY_IMPLEMENTATION; all tasks Mid/Cheap), diff 90d74eb2..b99a58ea. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran stepDefinitions.test.ts 75/0, jobsRedGate.test.ts 22/0, jobsRedGatePython.test.ts 22/0, typecheck exit 0; .harness/evidence/M63zzf-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from owner direction in chat. 4 criteria; shape OK (job API with a scripted model); signals none; one outcome. Split from the outline change with M63zze.
- Owner stop named in the Outcome: part 2 (quote/slash corrections) changes what jobsRedGate.test.ts M63zr-AC3 and M63zz-AC2 see on attempt 1; ask before building it.
- Next after DONE: the fix-loop driver is restarted with --round 3 --feature e2e-front-end-screen (2 tries left); not by this milestone.

