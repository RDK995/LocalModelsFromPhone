## M63zzc — Quoted values in a step are written as {string}: the step-definition request states the rule with an example, and the lint and step-matching feedback point back to it, so a quoted step is no longer pasted in broken or stripped of its quotes

Status: DONE

### Outcome

FR149 (AC147 test part). Fix loop round 3's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T21-49-11-479Z-fi9mfd, diagnosis `.harness/evidence/e2e/2026-11-07T21-49-11-479Z-fi9mfd/diagnosis.md`, its proposed fix (all three parts). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code (prompt and feedback text). Signals: none (one subsystem, the server jobs module C16: stepDefinitionsRequest in server/src/jobs/stepDefinitions.ts around lines 650-700 and a new exported hint beside LITERAL_SLASH_HINT (~line 504); the tidy lint/typecheck failure feedback in server/src/jobs/jobs.ts around line 1906 and the "Unmatched feature steps" feedback around lines 1949-1956; tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: whenever an approved step holds a double-quoted value, the step-definitions request (TypeScript and Python) states: "Each double-quoted value in a feature step, such as \"@vitejs/plugin-react\" or \"/src/main.tsx\", must be written as {string} in the expression, with one string parameter per {string}. Never copy the quotes or the quoted text into the expression, and never remove them." plus a one-line example (`Then("index.html references {string}", (src: string) => ...)` for `Then index.html references "/src/main.tsx"`; the behave form for Python); it is placed so the user message is identical on every attempt (jobsRedGate.test.ts ~line 268 compares attempt 1 and 2 user messages and must stay unchanged). Part 2: when the step files fail lint or typecheck and a line the output names is a step-definition call whose sentence holds a quoted value from an approved step, the same {string} hint goes into the retry feedback before the raw output. Part 3: in the step-matching failure, an unmatched line that some written expression matches once the line's double quotes are removed adds "Your expression dropped the quotes; write {string} for each quoted value." Every check, the attempt count, LITERAL_SLASH_HINT and when it fires, and the scenario stage's quoting are unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature 18bc7a46, job f356819d) are moved aside and the test server is restarted on this code.

Owns: FR149. Traces to: FR149, AC147, FR140, FR146, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzc.md — RECORDED: C16 and C9 observed, 4 of 10 files attributed, 0 edges; 1 claim mismatch (C9 observed not claimed: untracked server/scripts/e2e-runner-package.test.ts)

### Acceptance Criteria

- [x] **M63zzc-AC1**: A test shows the step_definitions model request holds the {string} rule and its one-line example when an approved step holds double-quoted text, for TypeScript and for Python, and does not hold it when no approved step does (AC147 (a), FR149 (1)).
- [x] **M63zzc-AC2**: A test shows a lint or typecheck failure on a step-definition line whose sentence holds a quoted value from an approved step puts the {string} hint into the next attempt's feedback, before the raw output (AC147 (b), FR149 (2)).
- [x] **M63zzc-AC3**: A test shows an unmatched feature line that a written expression matches only once the line's quotes are removed adds "Your expression dropped the quotes; write {string} for each quoted value." to the step-matching feedback, and a line unmatched for another reason does not (AC147 (c), FR149 (3)).
- [x] **M63zzc-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests pass with counts recorded (AC147, FR149 (4), FR137).

### Baseline

6de1e25f20865deee9ed5e3f90caf284ff47a20c on m63zzc-quoted-values-as-string

### Evidence

- M63zzc-AC1: server/src/jobs/stepDefinitions.test.ts 'M63zzc-AC1' x3 (TS rule and example in the first user message, identical on a retry; Python rule and behave example; no rule when no approved step holds a quoted value); verifier .harness/evidence/M63zzc-T1-verifier.log; jobsRedGate.test.ts (attempt 1/2 identical user message) in .harness/evidence/M63zzc-T1-redgate.log.
- M63zzc-AC2: server/src/jobs/stepDefinitions.test.ts 'M63zzc-AC2' x3 (tsc, path:line:col and eslint stylish outputs naming a quoted call line give the hint before the raw output via stepFileChecksReason; another line or a non-approved quoted value give none; Python decorator line); verifier log.
- M63zzc-AC3: server/src/jobs/stepDefinitions.test.ts 'M63zzc-AC3' x3 (TS dropped quotes listed in droppedQuotes and unmatchedStepsReason holds "Your expression dropped the quotes; write {string} for each quoted value."; unmatched for another reason does not; Python by keyword); verifier log.
- M63zzc-AC4: git diff 6de1e25f -- server/src/jobs/stepDefinitions.test.ts: 77 added, 1 removed (the import line, which gained names; 0 expect lines removed or changed) (verifier); stepDefinitions.test.ts 56 pass 0 fail 153 expect(); bun run typecheck (tsc --noEmit) exit 0; jobsRedGate.test.ts 20 pass 0 fail 181 expect().
- Tasks: T0 archive M63zy detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 3522 -> 3483 lines), c7b444d9. T1 (Mid/sonnet, ORDINARY_IMPLEMENTATION: prompt and feedback changes across two production files with lint-output line parsing), attempt 3 PASS, verifier PASS on the packet command (its extra filtered jobsRedGate run timed out; orchestrator ran the whole file once: 20 pass), dd14eec7.

### Validation

- `cd server && bun test src/jobs/stepDefinitions.test.ts && bun run typecheck` - 56 pass 0 fail; typecheck exit 0 (.harness/evidence/M63zzc-T1-verifier.log).
- `cd server && bun test src/http/jobsRedGate.test.ts` - 20 pass 0 fail (.harness/evidence/M63zzc-T1-redgate.log). Run the whole file: `-t "a retry succeeds"` alone times out because the test depends on earlier tests in the file.

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_MID; diff 6de1e25f..ac823495). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran stepDefinitions.test.ts 56 pass 0 fail, typecheck clean, jobsRedGate.test.ts 20 pass 0 fail; noted (not a finding) that no test drives jobs.ts wiring directly, only the exported helpers and the jobsRedGate regression run.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 by the FR141 driver's plan-fix session (run 2026-11-07T21-49-11-479Z-fi9mfd, fix loop round 3 under the owner's 2026-11-07 FR137 amendment of at least 5 more rounds). 4 criteria; shape OK (prompt and feedback text reached through the step_definitions model call, as M63zr and M63zz); signals none; one outcome, not split.
- Seen in the diagnosis, not this milestone's work: in proposal 1 the step-definition review found the step file cut off; the main cause is the model's answer (qwen3-coder-next), the checks worked as designed.
- Next after DONE (routine (5)): no runner running; test server stopped; move-aside --project e2e-front-end-screen (this run's leftovers: feature 18bc7a46, job f356819d); test server started on HEAD; re-run the same test feature live as round 3.
- T1 worker reports tests were written after the code (no separate Red run); no Red log recorded.
- Python wording: FR149 (1) fixes one rule text for both languages ("written as {string} ... never copy the quotes"), while the behave example correctly keeps quotes around a {name} field; a Python model may read the two as contradictory. Not changed: the requirement text is fixed.
- jobs.ts tidy-failure branch now reads each written step file to build the hint (inside the existing try; the files were just written).

