## M63ze — A feature job whose 4 step-definition attempts all fail has its checks sent back once for a rewrite the owner approves, then gets a fresh 4 attempts

Status: DONE

### Outcome

FR131 (AC129 send-back part), first slice of the 2026-11-04 batch (FR130-FR133). Signals: CONCURRENCY_LIFECYCLE (a job's lifecycle gains a way back from step-definition exhaustion to its scenario proposal and owner approval, instead of *stuck*) - one signal, seam checked: the send-back is one mechanism with one trigger (FR67's 4th failed attempt, server/src/jobs/jobs.ts around the MAX_STEP_DEFINITION_ATTEMPTS loop and the stuck call) and one reuse of the existing proposal/review/approval path; the provable-check rule (FR130) and the retry carry-over (FR132) are cut out to M63zf and M63zg; not split further. When a job has used FR67's 4 step-definition attempts it is not made *stuck* the first time: its checks go back to FR66's proposer with the reason of each of the 4 attempts; approved feature checks put in by code (FR125) are given to the proposer as rewritable for this send-back only; the rewrite passes FR78(A) as usual and is shown to the owner with a short plain-words note that the checks were sent back because tests could not be written for them, and why; the owner approves or rejects as usual (not one of the owner's 3 rejections); approved checks get a fresh 4 attempts; at most one such send-back per job, a second exhaustion makes the job *stuck* as today; separate from FR67's mislabel and locked-check send-backs and their cap of 2. An approved rewrite that changes or replaces a feature check put in by code replaces the feature's saved check for that job (FR112), and the feature screen and later steps (FR107, FR113) use it. Nothing is committed to the project before the red gate passes. The job record keeps the send-back, its reasons and both versions. The phone's job check approval shows the note. Likely files (re-check from source): server/src/jobs/jobs.ts, server/src/jobs/featureJobs.ts, server/src/jobs/featureStore.ts, server/src/jobs/featureJobChecks.ts, mobile/src/app/job/[id].tsx or its helper. Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR131. Traces to: FR131, FR67, FR66, FR78, FR125, FR112, FR107, FR113, AC129, AC131.

### Architecture

C1, C2, C4, C7, C16

### As-Built

- .harness/as-built/M63ze.md — RECORDED: 19 of 19 files attributed, C1 C4 C16 observed, 3 edges, 2 claim mismatches (C2, C7 not changed)

### Acceptance Criteria

- [x] **M63ze-AC1**: Server tests with a stubbed model show that a job whose 4 step-definition attempts (FR67) all fail is not made *stuck* the first time: its checks go back to the scenario proposer with the reason of each of the 4 attempts, approved feature checks put in by code (FR125) given as rewritable for this send-back only; the rewrite passes FR78(A) as usual and the job waits for the owner's approval with a short plain-words note that the checks were sent back because tests could not be written for them, and why; an owner rejection here is handled as usual and this send-back is not one of the owner's 3 rejections (FR131, AC129).
- [x] **M63ze-AC2**: Server tests show that once the owner approves the rewrite the job gets a fresh 4 step-definition attempts, and a second exhaustion makes it *stuck* as today; at most one such send-back per job, and it does not use FR67's mislabel/locked-check cap of 2; nothing is committed to the project before the red gate passes; the job record keeps the send-back, its reasons and both versions (FR131, AC129).
- [x] **M63ze-AC3**: Server tests show that when an approved rewrite changes or replaces a feature check put in by code, the feature's saved check for that job (FR112) is replaced by the approved rewrite, and GET /v1/features/{id} and the later steps that use the feature's checks (FR107, FR113) show and use the new one (FR131, AC129).
- [x] **M63ze-AC4**: Mobile tests show a job's check approval ("Check these scenarios") shows the send-back note above the rewritten checks when the Mac sends one, and is unchanged when it does not (FR131).

### Baseline

f3bff460230494aa1dd2f33749cafaf9db3ef75b on m63ze-checks-sent-back-once

### Evidence

Tasks:
- T1 - server: 4 failed step-definition attempts send the checks back once (FR131)   Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid PASS; commit bf1b68e0; packet .harness/tasks/M63ze-T1.md
- T2 - server: approved rewrite replaces the feature's saved check for that job (FR131, FR112)   Mid (ORDINARY_IMPLEMENTATION), attempt 3 Mid FAIL; attempt 4 Top PASS; commit 70dec38b; packet .harness/tasks/M63ze-T2.md
- T3 - mobile + shared: check approval shows the send-back note   Cheap (BOUNDED_LOW_RISK), attempt 1 Cheap PASS; commit 20745ceb; packet .harness/tasks/M63ze-T3.md
  Routing: T2 attempt 3 Mid FAIL (verifier: FR113 use untested) -> attempt 4 Top (Escalated: tier) PASS.

Criteria evidence:
- M63ze-AC1: server/src/http/jobsUntestableSendBack.test.ts "M63ze-AC1: 4 failed attempts send the checks back, not stuck..." (waiting_for approval, stuck null, 4 reasons each in the proposer request, exact note, 1 scenario review, 0 rejections, 2 rejections keep the note, 3rd -> not_agreed) and "M63ze-AC1: a feature job's feature checks are rewritable..." ("For this rewrite only", rewritten first scenario kept labelled new, original in untestable_sent_back.feature_checks) - .harness/evidence/M63ze-T1-verifier.log (exit 0, 125/0)
- M63ze-AC2: jobsUntestableSendBack.test.ts "M63ze-AC2: after the owner approves the rewrite..." (8 step-definition calls, stuck with today's reason, 2 proposals, one marker, one checks_sent_back_untestable event, no 'ken-code: checks frozen' commit) and "M63ze-AC2: this send-back does not use the mislabel/locked-check cap" - .harness/evidence/M63ze-T1-verifier.log
- M63ze-AC3: server/src/http/featureChecksRewritten.test.ts: "approving the rewrite replaces job 1's saved check, leaves job 2's..." (GET /v1/features/{id} plan.checks.scenarios, check_jobs [1,2], checks_text/checks_feature, featureChecksOfJob), "after the approved rewrite, job 1's sign-off approval runs the feature's checks (FR113 / FR107) with the rewrite" (run names [Shout loudly at Ann, Shout at Bob], rewrite pass), non-feature and no-open-send-back unchanged, replaceFeatureChecksOfJob unit - .harness/evidence/M63ze-T2-verifier.log (exit 0, 38/0)
- M63ze-AC4: mobile/src/ui/jobsScreen.test.ts 3 "M63ze-AC4:" untestableNote tests; mobile/src/app-routing/untestableNote.structure.test.ts (job-untestable-note inside Check these scenarios, conditional, before checks and job-approve) - .harness/evidence/M63ze-T3-verifier.log (exit 0, 98/0)

Existing tests edited (owner OK 2026-11-04 "Yes, update them (Recommended)", AC131 - each pins a job made stuck at its first step-definition exhaustion):
1. server/src/http/jobsRedGate.test.ts: test-local helper alreadySentBackOnce(id) (writes proposals[0].untestable_sent_back into the job JSON before approve) called in shared approved(); needed by "M51za-AC3: every reply unmatched ends stuck after exactly 4 step_definitions calls...", "M39-AC2/AC3: pending, no assertion and a compile error are each rejected; 4 failures in total make the job stuck...", the M39-AC2/AC3 throwing-Given test, and the two M51o-AC3 tests; no assertion changed (M63ze-T1, AC131: stuck at first exhaustion)
2. server/src/http/jobsRedGatePython.test.ts: same helper in shared approved(); M51za-AC3 (Python) and the two M39-AC2 Python tests; no assertion changed (M63ze-T1, AC131)
3. server/src/http/jobsStepFileChecks.test.ts: same helper in shared approved(); "M51o-AC3: lint/typecheck and red-gate failures share one budget..." and "M51o-AC3: when the fourth failure is a lint/typecheck failure, the stuck record names it"; no assertion changed (M63ze-T1, AC131)
4. server/src/http/jobsStuckReason.test.ts: same helper in shared approve(); "M51m-AC2: the step definitions fail the red gate every time (keeps its richer stuck view)"; no assertion changed (M63ze-T1, AC131)
5. server/src/http/jobsStepParameterReplay01.test.ts: same helper in replay(); M51zzd-AC1 and "M51zzd-AC3: refused on all 4 attempts the job is stuck, naming the step parameter check"; no assertion changed (M63ze-T1, AC131)
6. server/src/http/jobsStepDefinitionReview.test.ts: readFileSync import + same helper in shared approved(); "M51q-AC2" (a fail on all 4 attempts makes the job stuck); no assertion changed (M63ze-T1, AC131)
7. server/src/http/jobsStuckExits.test.ts: readFileSync import + helper called inline in "the two exits from stuck (M45-AC3)" (from stuck before the checks were frozen); no assertion changed (M63ze-T1, AC131)
8. server/src/http/jobsMislabelSendBack.test.ts: helper called inline in "M51zza-AC4: a mislabel sign followed by a different result does not send the job back; 4 attempts then stuck as before"; no assertion changed (M63ze-T1, AC131)

### Validation

- For the reviewer (focused only, owner 2026-10-18; run each in the foreground, never the full server suite):
  - T1: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepParameterReplay01.test.ts src/http/jobsStuckReason.test.ts src/http/jobsStuckExits.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobProvesChecks.test.ts` -> exit 0, 125 pass / 0 fail
  - T2: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureChecksRewritten.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobOwnChecks.test.ts src/http/featureChecksRun.test.ts src/http/featureJobsApprove.test.ts src/http/featuresWiring.test.ts src/http/featureRecord.test.ts` -> exit 0, 38 pass / 0 fail
  - T3: `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test src/ui/jobsScreen.test.ts src/app-routing/untestableNote.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobCheckLayout.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts` -> exit 0, 98 pass / 0 fail
- Full server and mobile suites run once at batch end (M63zh, AC131).

### Review

- Cycle 1 (2026-11-04): PASS, tier Top (opus, HIGHEST_TASK_TOP), scope FULL, diff f3bff460..70dec38b. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS. Findings: 0 BLOCKER, 0 IMPORTANT, 2 OPTIONAL (recorded under Follow-ups). Reviewer validation log: .harness/evidence/M63ze-review.log (server typecheck + focused 125/0, 33/0; mobile typecheck + focused 98/0; full mobile suite 1609/0; full server suite deferred to M63zh AC131).

### Review Cycles

0

### Follow-ups

- Size/shape: 4 criteria (run it); shape OK (server tests through the job runner and GET /v1/features/{id}, plus mobile tests over the real job screen). Signal CONCURRENCY_LIFECYCLE only - seam checked, not split. About 4-5 production files, 3-4 worker tasks.
- Ordering: Planned 2026-11-04 after requirements commit 3680f863 (FR130-FR133, AC129-AC131, AC105 amended: the M64 phone run is redone after AC129-AC131 pass, by re-plan the rest on a32f6a77) on the owner's decision 2026-11-04 "Yes, build the fixes (Recommended)"; inserted before M64 after M63zd (suffixed, not renumbered). Order M63ze (server + phone: a job whose 4 step-definition attempts all fail has its checks sent back once for a rewrite with a note the owner sees and approves, then a fresh 4 attempts; a rewritten feature check replaces the feature's saved check; FR131, AC129 part) -> M63zf (server: the provable-check rule in every checks-writing request including the send-back, the scenario review turning down checks that need a server, browser, network or person, and a copied feature check it fails going straight to M63ze's send-back; FR130, AC129 rest) -> M63zg (server: try again carries the most recently approved checks of an earlier try by code, no proposal, no approval wait, fresh 4 attempts and send-back; FR132, AC130 server part) -> M63zh (phone, with any server field it needs: each planned job shown once as its latest try, 'n earlier tries' tucked away, earlier-try banner and link, counts over latest tries; FR133, AC130 rest; then the batch's server and mobile typecheck and full suites, AC131) -> M64 (readiness re-check with the server restart AC105 says this needs, asked for with the owner's OK; step list rewritten for re-plan the rest; then the owner's phone session). The send-back comes first because it is the safety net for the failure the owner saw (job 1 stuck twice at its step definitions) and the lifecycle change most likely to be wrong; the rule then feeds it, the retry then relies on both (a fresh send-back per try), and the phone change closes the batch with the full suites, as M63zd did.
- As-built claim mismatches: C2 (mobile API client) and C7 (Ollama client) listed in Architecture but no file under them changed; the change reaches C2 only through the shared/api.ts JobProposalView type and C7 only through request content. Not a deviation.
- jobsUntestableSendBack.test.ts defines expectNoWorktreeOrBranch but never calls it; worktree removal at the send-back is asserted only as worktree === null (verifier T1 note).
- Existing first-exhaustion tests were updated by pre-marking the send-back as used (fixture), not by driving through it; assertions unchanged. Other server test files not in the focused lists may also pin first-exhaustion stuck; the full server suite at M63zh (AC131) will show them.
- A signed-off feature job's step definitions join the project's step library, so a later test proposing the same check ends stuck; featureChecksRewritten.test.ts orders its FR113 test last for this reason (worker T2 note).
- Review OPTIONAL 1 (cycle 1): call expectNoWorktreeOrBranch after waitForApproval(id, 2) in the first AC1 test of jobsUntestableSendBack.test.ts.
- Review OPTIONAL 2 (cycle 1): jobs.ts sendBackUntestable writes no mark when no approved proposal lacks a checks_sent_back/untestable_sent_back mark, so the once-per-job gate never closes and no note shows; unreachable today, may matter in M63zg (retry carrying approved checks with no proposal). Fix: record the send-back on the job, or always mark the latest proposal.
