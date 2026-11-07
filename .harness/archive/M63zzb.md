## M63zzb — Step-definition checks on page markup accept every ordinary way of writing it, and the step-definition review fails checks that reject a correct result, so a correct page is no longer turned down by a too-strict frozen check

Status: DONE

### Outcome

FR148 (AC146 test part). Fix loop round 2's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T21-17-04-272Z-vjzpxi, diagnosis `.harness/evidence/e2e/2026-11-07T21-17-04-272Z-vjzpxi/diagnosis.md`, its proposed fix. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code (prompt text). Signals: none (one subsystem, the server jobs module C16: the step-definition writer system prompt in server/src/jobs/stepDefinitions.ts around line 684, the step-definition review system prompt in server/src/jobs/jobs.ts around lines 3943-3955, STEP_DEFINITION_REVIEW_EXAMPLES in server/src/jobs/reviewExamples.ts; tests in server/src/http/jobsStepDefinitionReview.test.ts; 3 production files, 1 test file; 1 worker task; one outcome). Part 1: the writer prompt gains a rule that a Then step checking file text or markup must accept every ordinary way of writing what the step's words say (any attribute order; for a label associated with an input, both a label wrapping the input and a label whose for matches the input's id) and must not demand a layout the step's words do not name; prefer tag and attribute lookups over one long regex for markup. Part 2: the review prompt gains fail reason (5) "a Then step rejects a correct result its words allow (for example it depends on attribute order or accepts only one of several ordinary forms)"; STEP_DEFINITION_REVIEW_EXAMPLES gains one short example from this case marked "expected verdict: fail" (the existing test counts exactly 2 "expected verdict: pass", so the new example must not use that phrase). Reasons (1)-(4), reply format and schema unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature a50e90aa, job 72660f04) are moved aside and the test server is restarted on this code.

Owns: FR148. Traces to: FR148, AC146, FR130, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzb.md — RECORDED: C16 and C9 observed, 5 of 8 files attributed, 2 edges; 1 claim mismatch (C9 observed not claimed: uncommitted server/scripts/e2e-runner-package.test.ts, header cites M63zx).

### Acceptance Criteria

- [x] **M63zzb-AC1**: A test shows the step-definition writer's system prompt (first message of the step_definitions model call) holds the new rule: any attribute order is accepted, a label associated with an input may wrap it or link by for/id, and no layout the step's words do not name is demanded (AC146 (a), FR148 (1)).
- [x] **M63zzb-AC2**: A test shows the step-definition review's system prompt holds fail reason (5) "a Then step rejects a correct result its words allow" and the new example marked "expected verdict: fail", and still holds reasons (1)-(4) and exactly two "expected verdict: pass" examples (AC146 (b), FR148 (2), (3)).
- [x] **M63zzb-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests pass with counts recorded (AC146, FR148 (3), FR137).

### Baseline

f66d306d58cd82effa17b64c31b403ca0590b691 on m63zzb-markup-checks-ordinary-forms

### Evidence

- M63zzb-AC1: server/src/http/jobsStepDefinitionReview.test.ts 'M63zzb-AC1' (first writer request's system message holds 'any attribute order', 'a label wrapping the input', 'a label whose for matches the input's id', 'never demand a layout the step's words do not name'); verifier .harness/evidence/M63zzb-T1-verifier.log.
- M63zzb-AC2: server/src/http/jobsStepDefinitionReview.test.ts 'M63zzb-AC2' (review system prompt holds '(5) a Then step rejects a correct result its words allow', 'depends on attribute order', '(expected verdict: fail)' x1, reasons (1)-(4), 'expected verdict: pass' x2); verifier .harness/evidence/M63zzb-T1-verifier.log.
- M63zzb-AC3: git diff f66d306d -- server/src/http/jobsStepDefinitionReview.test.ts: 27 added, 0 removed (verifier); jobsStepDefinitionReview.test.ts 14 pass 0 fail 211 expect() calls, bun run typecheck (tsc --noEmit) exit 0 (verifier run).
- Tasks: T0 archive M63zw detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 3504 -> 3465 lines), 726e7170. T1 (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS, verifier PASS, 9d438a98.

### Validation

- `cd server && bun test src/http/jobsStepDefinitionReview.test.ts && bun run typecheck` -> 14 pass 0 fail, tsc exit 0 (verifier run); reviewer runs once. Artifacts: .harness/evidence/M63zzb-T1-worker.log, .harness/evidence/M63zzb-T1-verifier.log.

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason REVIEW_FLOOR (highest task Cheap); diff f66d306d..2230cda8). AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran jobsStepDefinitionReview.test.ts 14 pass 0 fail (211 expect), typecheck exit 0; test diff 27 added, 0 removed. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 by the FR141 driver's plan-fix session (run 2026-11-07T21-17-04-272Z-vjzpxi, fix loop round 2 under the owner's 2026-11-07 FR137 amendment of at least 5 more rounds). 3 criteria; shape OK (prompt text reached through the step_definitions and step_definition_review model calls, as M63zr); signals none; one outcome, not split.
- Seen in the diagnosis, not this milestone's work: the task split produced two tasks editing the same file against the same frozen checks; the worker spent turns on searches, a dry run and a refused ls.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature a50e90aa, job 72660f04); test server started on HEAD; re-run the same test feature live as round 2.
- milestones.md 3465 lines after archiving M63zw (T0); still past the ~400-line threshold - later phases should keep archiving older settled milestones (M63zy, M63zx, M63zz next).

