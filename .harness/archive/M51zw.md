## M51zw — A proposed new step with brackets, braces or slashes is sent back asking for plain words, in both kits

Status: DONE

### Outcome

AC62 (owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464). M51zs job 01 (01-ts-farewell) ended stuck at the red gate: the approved new step `I call farewell("Ken")` contains parentheses, which Cucumber Expressions read as optional text, and the model's step definitions never escaped them in 4 attempts. Within FR66: `checkProposal` (server/src/jobs/scenarios.ts) refuses a proposal whose step marked new contains any of ( ) { } / \, with a reason naming the scenario, the step and the character, asking for plain words and giving a worked example such as `I say farewell to "Ken"`; double-quoted values stay allowed; library steps (phrase + args) are not affected; the rule applies to the TypeScript and Python kits alike; the proposal request (`proposalRequest` in server/src/jobs/jobs.ts) states the rule up front; a refusal uses one of FR66's 3 proposal attempts (unchanged). A replay of job 01's M51zs model exchange (.harness/evidence/M51zs/records/01-ts-farewell.json) through the server API with a scripted fake Ollama shows `I call farewell("Ken")` refused with that reason. No live action. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs scenarios.ts checkProposal and jobs.ts proposalRequest, about 2 production files, 3-4 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC62.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zw.md - RECORDED: 5 of 5 files attributed, components C16, 1 edge, 1 claim mismatch (C16 defined in D-M36-1, not in architecture.md Components C1-C15)

### Acceptance Criteria

- [x] **M51zw-AC1**: checkProposal unit tests show a proposal is refused when a step marked new contains any one of `(` `)` `{` `}` `/` `\` (each character tested); the reason names the scenario, the step and the character, asks for plain words, and gives a worked example such as `I say farewell to "Ken"`. A new step with double-quoted values and no such character (e.g. `I say farewell to "Ken"`) passes, and library steps (`phrase` + `args`) are not affected by the rule. The refusal tests fail on the code at 83c6464.
- [x] **M51zw-AC2**: Through the server API with a scripted fake Ollama, for a TypeScript-kit project and a Python-kit project alike: the first proposal request recorded in the job's model calls states the rule up front (no ( ) { } / \ in a new step; plain words; double-quoted values allowed), and a proposal with such a character in a new step is refused with checkProposal's reason, which the next proposal request carries. Tests fail on the code at 83c6464.
- [x] **M51zw-AC3**: Through the server API with a scripted fake Ollama, a refusal under the new rule uses one of FR66's proposal attempts: MAX_PROPOSAL_ATTEMPTS stays 3, and a job whose replies keep such a character in a new step ends stuck after 3 attempts with the reason text.
- [x] **M51zw-AC4**: A test replays job 01's M51zs model exchange (`.harness/evidence/M51zs/records/01-ts-farewell.json`: the recorded replies served in order by the scripted fake Ollama) through the server API and shows the proposal with `I call farewell("Ken")` refused with the new reason (the scenario, the step and the `(` character named) in the request that follows it.
- [x] **M51zw-AC5**: The existing proposal, review and library-match tests (scenarios.test.ts, jobsProposalLibraryMatch.test.ts, jobsProposals.test.ts, jobsProposalRules.test.ts, jobsProposalRetryFixes.test.ts, jobsScenarioLabels.test.ts, jobsScenarioReview.test.ts) pass with none removed or weakened, and `bun run typecheck` exits 0. The full server suite is not run for this milestone (owner instruction 2026-10-18); focused foreground groups only.

### Baseline

ab8e84eb31fe1db1bd3bb76fc45c1a89338b80b4 on m51zw-new-step-plain-words

### Evidence

- M51zw-T1 (checkProposal rule + unit tests): Mid, attempt 3, PASS, commit 3bfc5e8. Verifier: `bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts && bun run typecheck` exit 0, 73 pass/0 fail (.harness/evidence/M51zw-T1-verifier.log); test diff additions only; baseline ab8e84e accepts `I call farewell("Ken")`, `a / b`, `a \ b`, current refuses each naming the character.
- M51zw-T2 (proposal request states the rule; API tests both kits, 3-attempt cap): Mid, attempt 3. New tests in server/src/http/jobsProposalPlainWords.test.ts pass (AC2, AC3, typescript and python); Red at 3bfc5e8: both AC2 tests fail on the request-rule assertion; typecheck exit 0. Packet command exit 1, 45/1: existing M51zq-AC5 fails, caused by T1's agreed rule (worktree runs: ab8e84e 7/0, 3bfc5e8 6/1) (.harness/evidence/M51zw-T2-verifier.log). Ladder not climbed: requirement conflict, not capability.
- M51zw-T4 (M51zq-AC5 replay strips brackets per AC62 amendment): Mid, attempt 3, PASS. Verifier: `bun test src/http/jobsProposalRetryFixes.test.ts` exit 0, 7 pass/0 fail; diff one hunk (comment, replaceAll on proposal replies only, guard expect); no existing expect changed (.harness/evidence/M51zw-T4-verifier.log).
- M51zw-T5 (typecheck fix for T4's line): Cheap attempt 1 BLOCKED (annotation-only packet; TS2550 replaceAll not in TS lib) -> Cheap attempt 2 PASS (split/join, same strings). Verifier: `bun run typecheck && bun test src/http/jobsProposalRetryFixes.test.ts` exit 0, 7/0 (.harness/evidence/M51zw-T5-verifier.log).
- M51zw-T3 (replay of M51zs job 01, AC4; plus AC1 title relabel in scenarios.test.ts): Cheap attempt 1 FAIL (request-side assertions not specific to the new reason) -> Cheap attempt 2 PASS. Verifier: `bun test src/http/jobsProposalPlainWords.test.ts src/jobs/scenarios.test.ts` exit 0, 70/0; mutant withholding the reason from the next request fails AC4 at the request-side assertion (.harness/evidence/M51zw-T3-verifier-attempt2.log).

### Validation

- M51zw-AC5 focused groups (from server/, foreground, at 3ba001a + T3; .harness/evidence/M51zw-AC5-focused.log): `bun test src/jobs/scenarios.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts` exit 0, 95 pass/0 fail; `bun test src/http/jobsProposalRetryFixes.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsProposalPlainWords.test.ts` exit 0, 32 pass/0 fail; `bun run typecheck` exit 0. Full server suite not run (owner instruction 2026-10-18).

### Review

- Cycle 1: PASS - tier Mid, reviewer sonnet (highest routed tier Mid), diff ab8e84e..8050ff7, whole milestone, every criterion graded; per-criterion AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran the two focused groups (95/0, 32/0) and typecheck (exit 0), log .harness/evidence/M51zw-review.log. Full suite not run (owner instruction 2026-10-18). No report file (PASS).

### Review Cycles

0

### Follow-ups

- T3 worker note: jobsProposalPlainWords.test.ts setup tests each rewrite the shared projects config, so a later describe cannot reuse an earlier project (the AC4 replay creates its own project `plain-replay-typescript`); latent test fragility, not changed (out of scope).
- Escalation resolved by the owner 2026-10-20 (recorded in requirements commit 2873576, AC62 amendment + Decisions entry "M51zw: the old job-06 replay test meets the new bracket rule"). Question asked in plain words: "One old test replays a saved conversation that contains brackets, and the new rule now stops it early. How should we handle it?" Options: "Tweak the old test (Recommended)" / "Allow empty brackets" / "Remove the old test". Owner's answer (verbatim, selected option): "Tweak the old test (Recommended)". Effect: the existing M51zq-AC5 replay test (server/src/http/jobsProposalRetryFixes.test.ts) may strip the brackets from run-9 job 06's recorded steps before replaying (greet() -> greet); nothing else it checks changes; this is the one allowed edit to an existing test. M51zw set back to IN_PROGRESS.
- BLOCKED for the owner (2026-10-20, implementation phase after T2). Human Escalation Contract:
  Problem: the agreed AC62 rule (no ( ) { } / \ in a new step) breaks an existing test that AC5 says must pass unchanged. M51zq-AC5 in server/src/http/jobsProposalRetryFixes.test.ts replays run-9 job 06's recorded model replies; the first recorded proposal contains the new steps `greet() is called with no arguments` and `the result of greet() is "Hello, friend!"`. The new rule refuses that proposal, so the scenario review the test checks is never asked for and the test fails at line 202 (`requests.find(isReview)` undefined). M51zw-AC1 (refuse parentheses) and M51zw-AC5 (that test passes, none removed or weakened) cannot both hold with the recorded replies as they are.
  Requirement/milestone affected: AC62; M51zw-AC1, M51zw-AC5 (and the M51zq-AC5 test from AC57-AC59's work).
  Attempts made: 1. T1 (Mid, accepted 3bfc5e8): rule + unit tests, 73/0. 2. T2 (Mid): prompt states the rule + API tests for both kits, new tests green, typecheck 0; packet command 45/1. Verifier ran jobsProposalRetryFixes.test.ts in temporary worktrees: ab8e84e 7 pass/0 fail, 3bfc5e8 6 pass/1 fail, same failure; record checked: first proposal reply has `greet()` in two new steps. Nothing in the repository resolves it: the rule has no switch, and allowing `()` would let the same Cucumber optional-text trap back in (job 06's own wording `greet()` would hit it).
  Remaining issue: the old replay test needs changing, or the rule needs an exception; either is the owner's call. T3 (replay of M51zs job 01, AC4) is packeted and not started.
  Recommended decision: let the old replay test be adjusted so it still checks what it was written for: before serving run-9 job 06's first recorded proposal, rewrite `greet()` to `greet` in its two new steps (the rest of the recording served unchanged), with a comment citing AC62. Then run T3 and the focused groups and send M51zw to review.
- Planning note: Planned 2026-10-20 (owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464). Size/shape: 5 criteria (run it); shape OK (server API with a scripted fake Ollama, as M51zq). Operational complexity: no signal (one subsystem, ~2 production files, 3-4 worker tasks, no live proof). Part 1 of a three-way plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES.
- Ordering: inserted after M51zv and before M52 by the owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464: M51zw (AC62: new steps may not contain ( ) { } / \, automated with a scripted fake Ollama and a replay of M51zs job 01) -> M51zx (AC63: job 01 alone on the live Mac, watched, up to 3 tries under one owner OK) -> M51zy (AC64: six-job re-run once, with a fresh owner OK, AC52's bar unchanged, job 01 recorded not required) -> M52, which starts only after M51zy passes or the owner decides otherwise (AC64). Split on IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proofs) and MULTIPLE_OUTCOMES (three independently demonstrable outcomes: the fix in tests, the single-job live pass, the six-job run). AC62-AC64 amend no FR (fix within FR66), so no FR is owned; each milestone traces to its AC. Same shape as M51zq -> M51zr -> M51zs.
- State-file size at AC62-AC64 planning: milestones.md 1636 -> 1758 lines, well past 400, but every settled milestone except M51zv (most recently settled, kept) is already an archived stub, and M52 is BLOCKED (kept); nothing archivable, nothing moved.
