## M51zj — A proposed step marked new whose words match a library step is sent back with the reason

Status: DONE

### Outcome

Run-8 fix b-A1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR66, no requirement amended). Run 8 job 02's proposal marked the library `Then the greeting is "..."` as a new step; the writer's definition was stripped as a library redefinition and the library Then cannot see the new work. The scenario-proposal check (checkProposal, scenarios.ts) now sends back a proposal in which a step labelled new matches a library step's pattern, naming the step and the library step it matches, so the model words its own new step. Second of seven milestones from that decision. Signals counted for this part: none named (one subsystem, server/src/jobs proposal check; about 2 files plus a test; 1 worker task; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zj.md - RECORDED: 4/4 files attributed; component C16; 2 cross-component edges (test to C4 createServer/routes; test to C16 createProject/scenarios); claim mismatches NONE

### Acceptance Criteria

- [x] **M51zj-AC1**: Through the server API with a scripted fake Ollama, a scenario proposal in which a step labelled new matches a library step pattern (a TypeScript cucumber-expression library step and a Python behave library step) is sent back with a reason naming the step and the library step it matches, and the retry request carries that reason.
- [x] **M51zj-AC2**: In the same tests, a proposal whose new steps match no library step, and one that reuses a library step unlabelled as new, pass the proposal check as before; existing proposal-check tests still pass unchanged.
- [x] **M51zj-AC3**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

be06a52221a81e02011f33f2315124c06db59a7b on m51zj-proposal-new-step-matches-library

### Evidence

Tasks (routing: entered tier, then each rung):
- M51zj-T1 — checkProposal sends back a new_step whose text a library pattern matches (TS keyword-free, Python keyword-aware, unmodelled patterns never), naming step and pattern; shared patternRegex/patternUnmodelled moved to scenarios.ts; unit + API tests both kits   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS (.harness/evidence/M51zj-T1-verifier.log); commit 0e07e08

- M51zj-AC1: server/src/http/jobsProposalLibraryMatch.test.ts:68-82 'M51zj-AC1' (API, scripted fake Ollama, TypeScript kit pattern `the greeting is {string}` and Python kit pattern `the greeting is "{expected}"`): the library Then marked new_step is sent back; detail names the step text, 'matches the library step "<pattern>"' and NEW_STEP_MATCHES_LIBRARY; the second proposal request carries it (l.79-81). Unit: scenarios.test.ts:570-592 (TS; Python Then rejected, same text as When accepted). Red at baseline: these 4 tests fail with production code at be06a52 (verifier scratch-worktree run) (.harness/evidence/M51zj-T1-verifier.log)
- M51zj-AC2: jobsProposalLibraryMatch.test.ts:84-109 (both kits): new steps matching no library step pass on the first reply; a library step reused as {phrase,args} plus another new step passes on the first reply. Unit scenarios.test.ts:594-608 (incl. unmodelled pattern `I have (a )cucumber` never sends back). Existing proposal-check tests pass unchanged; scenarios.test.ts diff vs HEAD is additions only; no other existing test file changed (.harness/evidence/M51zj-T1-verifier.log)
- M51zj-AC3: Focused command (changed test files + dependent proposal/step-definition files) exit 0: 114 pass 0 fail across 6 files; `bun run typecheck` (tsc --noEmit) exit 0. Full `bun test` deliberately NOT run per owner instruction 2026-10-18 (runs once in M51zo-AC4) (.harness/evidence/M51zj-T1-verifier.log)

### Validation

- `cd server && bun test src/jobs/scenarios.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts src/http/jobsScenarioLabels.test.ts && bun run typecheck` -> exit 0, 114 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zj-T1-verifier.log)
- Full server `bun test`: deliberately NOT run for this milestone per owner instruction 2026-10-18 (M51zj-AC3); it runs once in M51zo-AC4.

### Review

Cycle 1: PASS - tier Mid, reviewer sonnet (reason ORDINARY_IMPLEMENTATION), diff be06a52..24114f3, whole milestone; AC1-AC3 all PASS; findings 0/0/0; scope RECORD_ONLY (nothing to correct). Reviewer re-ran 6 focused files 114/0 and typecheck; full suite not run per owner instruction 2026-10-18 (deferred to M51zo-AC4).

### Review Cycles

0

### Follow-ups

- State-file size: milestones.md 2151 lines after archiving M51zh; the rest cannot be archived yet (M51 is the open/BLOCKED milestone holding ~467 lines; M51zi is the most recently settled).
- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with the scripted fake Ollama); part 2 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
