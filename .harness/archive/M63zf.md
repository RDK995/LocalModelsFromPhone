## M63zf — Every call that writes checks is told they must be provable by a test inside the project, and the scenario review turns down checks that need a server, a browser, the network or a person

Status: DONE

### Outcome

FR130 (AC129 rule and review part), second slice of the 2026-11-04 batch; builds on M63ze's send-back. Signals: none (prompt text in about 5 request builders, one review instruction and one routing rule; about 3 production files, 2-3 worker tasks). Every model call that writes checks - a job's scenario proposal (FR66, including M63ze's send-back), the feature checks call (FR112/FR119), its fix-up (FR116) and a re-plan's checks call (FR106) - is told that each scenario must be provable by a test run on its own inside the project: by reading the project's files, by running the project's own commands (for example its build or typecheck script) or by calling its code; never by starting a server and leaving it running, opening or driving a browser, using the network, or a person looking at something. FR78(A)'s scenario review fails a scenario that breaks this rule, naming the scenario and the step, as one of its reasons, and the proposal goes back to the proposer as FR78(A) says. A feature check put into the proposal by code (FR125) that the review fails for this rule is not rewritten by the proposer in that loop: it goes straight to FR131's send-back (M63ze) before any step definition is written, and counts as that job's one send-back. Feature checks themselves get no model review; FR112's code refusals are unchanged. Likely files (re-check from source): server/src/jobs/jobs.ts (proposalRequest, scenarioReviewRequest, review reasons handling), server/src/jobs/featurePlan.ts (FEATURE_CHECKS_INSTRUCTION, FEATURE_CHECKS_FIXUP_INSTRUCTION, FEATURE_REPLAN_CHECKS_INSTRUCTION), server/src/jobs/featureJobChecks.ts. Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR130. Traces to: FR130, FR131, FR66, FR78, FR106, FR112, FR116, FR119, FR125, AC129, AC131.

### Architecture

C4, C7, C16

### As-Built

- .harness/as-built/M63zf.md — RECORDED: 8 of 14 files attributed, C4 C16 observed, 4 edges, 2 claim mismatches (C7 no file changed; C4 only test files changed)

### Acceptance Criteria

- [x] **M63zf-AC1**: Server tests with a stubbed model show the provable-check rule (prove by reading the project's files, running its own commands or calling its code; never by starting a server and leaving it running, opening or driving a browser, using the network, or a person looking at something) is in every checks-writing request: a job's scenario proposal (including FR131's send-back), the feature checks call, its fix-up and a re-plan's checks call (FR130, AC129).
- [x] **M63zf-AC2**: Server tests show FR78(A)'s scenario review request carries the rule, and a review that fails a scenario for needing a running server, a browser, the network or a person sends the proposal back to the proposer with a reason naming the scenario and the step; feature checks get no model review and FR112's code refusals are unchanged (FR130, AC129).
- [x] **M63zf-AC3**: Server tests show a feature check put in by code (FR125) that the scenario review fails for this rule is not sent to the proposer in the normal review loop but goes straight to FR131's send-back, with feature checks rewritable, before any step definition is written, and that this counts as the job's one send-back (FR130, FR131, AC129).

### Baseline

75d4433a0539e9732d09d4781cad90de6b58c479 on m63zf-provable-checks

### Evidence

Tasks:
- T1 - server: provable-check rule in every checks-writing request (FR130)   Cheap (BOUNDED_LOW_RISK), attempt 1 Cheap PASS; commit ca49198a; packet .harness/tasks/M63zf-T1.md
- T2 - server: scenario review carries the rule as condition (7) and an untestable flag on its reasons (FR130)   Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS on evidence (verifier exit 1, 86/1: the one failure, jobsReviewModel.test.ts M51y-AC2, also fails at ca49198a and 75d4433a - pre-existing since M63ze T1 bf1b68e0; fixed by T4); commit a47a0272; packet .harness/tasks/M63zf-T2.md
- T3 - server: a put-in feature check the review fails for the rule goes straight to FR131's send-back, as the job's one send-back (FR130, FR131)   Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; commit 56ce7bf1; packet .harness/tasks/M63zf-T3.md
- T4 - server tests: M51y-AC2 through the one send-back (AC131 class); T2 test name   Cheap (BOUNDED_LOW_RISK), attempt 1 Cheap PASS; commit 352b6f35; packet .harness/tasks/M63zf-T4.md

Criteria evidence:
- M63zf-AC1: server/src/http/provableCheckRule.test.ts: 'M63zf-AC1:' tests capture from the stubbed model the first job proposal, the FR131 send-back proposal, the feature checks call, the fix-up and the re-plan checks call, each carrying PROVABLE_CHECK_RULE; rule text names each part - .harness/evidence/M63zf-T1-verifier.log (exit 0, 68/0)
- M63zf-AC2: server/src/http/scenarioReviewProvableRule.test.ts: review request carries condition (7) with the rule and untestable in the reason schema; an untestable fail goes back to the proposer naming scenario and step ('the development server is started'), no owner rejection; verdict keeps untestable; feature planning makes no review call; FR112 refusals: featureChecksCall.test.ts unedited, passing - .harness/evidence/M63zf-T2-verifier.log, .harness/evidence/M63zf-T4-verifier.log (exit 0, 14/0)
- M63zf-AC3: server/src/http/featureCheckReviewSendBack.test.ts: failed put-in feature check skips the normal loop, rewritable send-back, rewrite reviewed and offered with untestable_note, 0 step_definitions calls before approval, untestable_review_sent_back + one event; after approval saved check replaced, exactly 4 step_definitions calls then stuck (one send-back); 3 controls normal loop - .harness/evidence/M63zf-T3-verifier.log (exit 0, 97/0)

Existing tests edited (owner OK 2026-11-04 "Yes, update them (Recommended)", AC131 - pins a job made stuck at its first step-definition exhaustion):
1. server/src/http/jobsReviewModel.test.ts: "M51y-AC2: a job that becomes stuck after its step-definition reviews has the job model loaded back first, and it stays loaded when the job is thrown away" - test-local alreadySentBackOnce(id) (as jobsRedGate.test.ts) called before approve, readFileSync import; no assertion changed (M63zf-T4; broken since M63ze T1, outside M63ze's focused set)

### Validation

- For the reviewer (focused only, owner 2026-10-18; run each in the foreground, never the full server suite):
  - T1 (68/0): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/provableCheckRule.test.ts src/jobs/featureChecksCall.test.ts src/http/featureChecksFreshWriter.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpProgress.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksProgress.test.ts src/http/featureChecksResume.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsProposalRetryFixes.test.ts`
  - T2 (expect 87/0 after T4): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/scenarioReviewProvableRule.test.ts src/http/provableCheckRule.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewReask.test.ts src/http/jobsReviewModel.test.ts src/http/jobsReviewReplay03.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsStepDefinitionReview.test.ts src/jobs/featureChecksCall.test.ts src/http/featurePlanChecks.test.ts src/http/featureChecksFreshWriter.test.ts`
  - T3 (97/0): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureCheckReviewSendBack.test.ts src/http/scenarioReviewProvableRule.test.ts src/http/provableCheckRule.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureChecksRewritten.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobProvesChecks.test.ts src/http/featureJobOwnChecks.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsRedGate.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsLockedCheckSendBack.test.ts`
  - T4 (14/0): `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/jobsReviewModel.test.ts src/http/scenarioReviewProvableRule.test.ts`
  - Full server and mobile suites run once at batch end (M63zh, AC131).

### Review

- Cycle 1 (2026-11-04): PASS, tier Mid (sonnet, HIGHEST_TASK_MID), scope FULL, diff 75d4433a..993c8712. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings: 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation log: .harness/evidence/M63zf-review.log (focused 33/0, neighbouring 55/0, tsc --noEmit clean; full server suite deferred to M63zh AC131).

### Review Cycles

0

### Follow-ups

- jobsReviewModel.test.ts: T4's helper was inserted between newJob's doc comment and newJob, so that comment now sits above the helper (cosmetic).
- The step-definition review schema has no test asserting it lacks 'untestable' (diff shows it unchanged; helper not exported).
- M63ze's focused set missed jobsReviewModel.test.ts M51y-AC2 (first-exhaustion stuck pin); other such pins may remain - the batch-end full suite (M63zh, AC131) is where they surface.
- Size/shape: 3 criteria (run it); shape OK (server tests through the job runner and the feature plan routes with a stubbed model). Operational signals: none.
- Ordering: Planned 2026-11-04 after requirements commit 3680f863 (FR130-FR133, AC129-AC131, AC105 amended: the M64 phone run is redone after AC129-AC131 pass, by re-plan the rest on a32f6a77) on the owner's decision 2026-11-04 "Yes, build the fixes (Recommended)"; inserted before M64 after M63zd (suffixed, not renumbered). Order M63ze (server + phone: a job whose 4 step-definition attempts all fail has its checks sent back once for a rewrite with a note the owner sees and approves, then a fresh 4 attempts; a rewritten feature check replaces the feature's saved check; FR131, AC129 part) -> M63zf (server: the provable-check rule in every checks-writing request including the send-back, the scenario review turning down checks that need a server, browser, network or person, and a copied feature check it fails going straight to M63ze's send-back; FR130, AC129 rest) -> M63zg (server: try again carries the most recently approved checks of an earlier try by code, no proposal, no approval wait, fresh 4 attempts and send-back; FR132, AC130 server part) -> M63zh (phone, with any server field it needs: each planned job shown once as its latest try, 'n earlier tries' tucked away, earlier-try banner and link, counts over latest tries; FR133, AC130 rest; then the batch's server and mobile typecheck and full suites, AC131) -> M64 (readiness re-check with the server restart AC105 says this needs, asked for with the owner's OK; step list rewritten for re-plan the rest; then the owner's phone session). The send-back comes first because it is the safety net for the failure the owner saw (job 1 stuck twice at its step definitions) and the lifecycle change most likely to be wrong; the rule then feeds it, the retry then relies on both (a fresh send-back per try), and the phone change closes the batch with the full suites, as M63zd did.
