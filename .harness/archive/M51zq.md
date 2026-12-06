## M51zq — After a proposal-check rejection, job 06's retries steer the model to a new wording instead of a dead end

Status: DONE

### Outcome

AC57 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Run 9 job 06 (06-py-greet-default) ended stuck at scenario proposal: FR78(A)'s review suggested wording that is the library Then, the retry repeated that advice beside the check's opposite instruction (and the check also offered 'use the library step' after a new When), and attempts 2 and 3 sent identical requests. Through the server API with a scripted fake Ollama: (a) the scenario-review request states that a step marked new may not use a library step's words and that the review must not suggest such wording; (b) a retry after a proposal-check rejection drops earlier review objections that conflict with the check's reason and puts the check's reason last, stated to take precedence; when the scenario's When is a new step the library-match reason offers only rewording, with a worked example; (c) a reply identical to the one just rejected makes the next retry say it is a repeat and name the step to change, so no two consecutive proposal requests in a job are identical. A replay of run-9 job 06's recorded model exchange shows each fix in the requests sent. FR66's 3 proposal attempts are unchanged. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs jobs.ts proposeScenarios/proposalRequest/scenarioReviewRequest and scenarios.ts checkProposal, about 2 production files, 4 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC57.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zq.md — RECORDED: 4/4 files attributed; component C16 (context C4, C7); 2 edges; no claim mismatches

### Acceptance Criteria

- [x] **M51zq-AC1**: Through the server API with a scripted fake Ollama, the FR78(A) scenario-review request recorded in the job's model calls states that a step marked new may not use the words of an existing library step and that the review must not suggest such wording; a test asserts this and fails on the code at 1b6e42c.
- [x] **M51zq-AC2**: Through the server API with a scripted fake Ollama: a proposal passes the check, the review fails it with a reason that suggests a library step's wording, and the rewritten proposal marks that wording new and is rejected by the library-match check; the next proposal request's last user message does not repeat the conflicting review objection, ends with the check's reason, and states that this reason takes precedence over earlier review advice. A review objection that does not conflict with the check's reason is still passed on. Tests fail on the code at 1b6e42c.
- [x] **M51zq-AC3**: When the scenario whose new step matches a library step has a new step as its When, the library-match reason offers only rewording the new step, with a worked example such as `greet returns "Hello, friend!"`, and does not offer reusing the library step; when the When is a library step, the existing reason (use the library step or reword) is unchanged. Shown in checkProposal unit tests and in the retry request through the API; the new-When test fails on the code at 1b6e42c.
- [x] **M51zq-AC4**: Through the server API with a scripted fake Ollama that returns the same proposal reply again after it was rejected, the next proposal request says the answer is a repeat of the rejected one and names the step to change, and no two consecutive proposal requests sent in the job are identical; FR66's MAX_PROPOSAL_ATTEMPTS stays 3 and a job whose replies never become usable still ends stuck after 3 attempts with the same reason text. Tests fail on the code at 1b6e42c.
- [x] **M51zq-AC5**: A test replays run-9 job 06's recorded model exchange (`.harness/evidence/M51/run9/records/06-py-greet-default.json`: the recorded replies served in order by the scripted fake Ollama) through the server API and shows fixes (a), (b) and (c) in the requests sent; the existing proposal, review and library-match tests (scenarios.test.ts, jobsProposalLibraryMatch.test.ts, jobsProposals.test.ts, jobsProposalRules.test.ts, jobsScenarioLabels.test.ts and the scenario-review tests) pass with none removed or weakened, and `bun run typecheck` exits 0. The full server suite is not run for this milestone (owner instruction 2026-10-18).

### Baseline

3de2c798ea138309f20228e2a6e8aa636437fc98 on m51zq-proposal-retry-fixes

### Evidence

- T1 — M51zq-AC1 review prompt rule    Cheap, attempt 1, PASS. M51zq-T1 (Cheap, attempt 1, PASS): scenarioReviewRequest system prompt gains the library-wording rule; 'M51zq-AC1' test in server/src/http/jobsProposalRetryFixes.test.ts reads the scenario_review model call through the API; red on old jobs.ts (verifier revert check, exit 1), green after; focused 9-file command 113 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zq-T1-verifier.log).
- T2 — M51zq-AC2/AC3 retry reason order and reword-only reason    Mid, attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION). Conflicting review objections dropped, check reason last with precedence sentence; new-When library-match reason offers only rewording with worked example; red on HEAD 2303819 production files (exit 1), green focused 9-file command 116 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zq-T2-verifier.log). Library-When variant shown at unit level only.
- T3 — M51zq-AC4 repeat detection    Mid, attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION). Repeat of the just-rejected reply is named with the step to change; consecutive proposal requests all differ; 3 attempts still end stuck with the same reason; red on HEAD 03da7d8 jobs.ts (exit 1), green focused 9-file command 117 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zq-T3-verifier.log). Repeat counter ordinal (fires only on a 4th request, unreachable at 3 attempts) untested.
- T4 — M51zq-AC5 run-9 job 06 replay    Mid, attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION). Test-only replay of the recorded exchange shows (a), (b), (c); fails on baseline 3de2c79 production files, green focused 9-file command 119 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zq-T4-verifier.log). Gap found: in the replay both review objections conflict and are dropped, so no precedence sentence is sent (AC2 asks for it); corrected in T5.
- T5 — M51zq-AC2 precedence sentence when all objections dropped    Cheap, attempt 1, PASS. Correction of the T4-found gap: precedence sentence sent whenever a review objected; red on HEAD d7679a5 jobs.ts (exit 1, 5 pass 2 fail), green focused 9-file command 120 pass 0 fail, typecheck exit 0 (.harness/evidence/M51zq-T5-verifier.log).

### Validation

- Milestone validation (focused, foreground; full server suite not run per owner instruction 2026-10-18): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewModel.test.ts src/http/jobsThinkingOff.test.ts && bun run typecheck` - last verified exit 0, 120 pass 0 fail across 9 files, tsc --noEmit clean, at the T5 tree committed 0177cda (.harness/evidence/M51zq-T5-verifier.log). Milestone diff: git diff 3de2c798ea138309f20228e2a6e8aa636437fc98 HEAD.

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (highest routed tier Mid: T2-T4 sonnet; T1, T5 haiku), diff 3de2c79..404768d, whole milestone, every criterion graded; per-criterion AC1-AC5 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran the focused 9-file command (120 pass, 0 fail) and typecheck exit 0 (`.harness/evidence/M51zq-review.log`). Full suite not run per owner instruction 2026-10-18. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Handoff 2026-10-19 resolved: continuation 1 ran T2-T4 and added correction T5 (precedence sentence when every review objection is dropped, found by the T4 replay); all five tasks accepted.
- Untested branch: the repeat counter ordinal ("(Nth time)") only fires on a 4th proposal request, which FR66's 3 attempts never reach; it is implemented but no test exercises it, and it would read "(3rd time)" for the third identical reply.
- AC3 library-When variant (reason unchanged) is shown in a checkProposal unit test only; the API retry-request test exercises the new-When variant.
- A step name containing quotes is quoted as-is in the repeat note, e.g. Change the step "the greeting is "Hello, friend!"".; the test pins that form.
- State file is ~2090 lines: every settled milestone before M51 is already archived to a stub; M51 is the most recently settled and stays in full per the archiving rule, so no further archiving was possible this phase.
- Planning note: Planned 2026-10-19 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Size/shape: 5 criteria (run it); shape OK (server API with a scripted fake Ollama, as M51zj). Operational complexity: no signal (one subsystem, ~2 production files, 4 worker tasks, no live proof). Part 1 of a three-way plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES.
- Ordering: inserted after M51 and before M52 by the owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c: M51zq (AC57: the three proposal-loop fixes, automated with a scripted fake Ollama and a replay of run-9 job 06) -> M51zr (AC58: job 06 alone on the live Mac, watched, up to 3 tries under one owner OK) -> M51zs (AC59: six-job re-run once, with a fresh owner OK, AC52's bar unchanged) -> M52, which starts only after M51zs passes or the owner decides otherwise (AC59). Split on IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proofs) and MULTIPLE_OUTCOMES (three independently demonstrable outcomes: the fixes in tests, the single-job live pass, the six-job run). AC57-AC59 amend no FR (fixes within FR66/FR78), so no FR is owned; each milestone traces to its AC.
