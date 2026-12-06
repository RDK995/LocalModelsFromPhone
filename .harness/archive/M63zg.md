## M63zg — Try again on a feature job keeps the checks the owner already approved on an earlier try, without asking again

Status: DONE

### Outcome

FR132 (AC130 server part), third slice of the 2026-11-04 batch; builds on M63ze (a fresh send-back per try). Signals: none (one carry-over path in the try-again job start; about 2-3 production files, 2-3 worker tasks; the job still enters its existing step-definition stage). When try again remakes a feature job (FR106, POST /v1/features/{id}/try-again) and an earlier try of the same planned job had checks approved by the owner (FR66, or FR131's rewrite), the new try takes the most recently approved set by code, exactly as approved with their labels: it makes no scenario proposal, does not ask the owner to approve them, and goes on to its step definitions with a fresh 4 attempts (FR67) and a fresh FR131 send-back. Its request is still rewritten (FR105) and it may still ask its questions (FR66). A try-again note (FR128) is given to the new try's calls as today and does not reopen the checks. Where no earlier try had approved checks, the new try proposes as FR66 and FR125 say. Re-plan the rest (FR106) is unchanged: it rewrites the checks of the jobs it replans. Likely files (re-check from source): server/src/jobs/featureJobs.ts (retryFeatureJob, startFeatureJob, latestEntriesByIndex), server/src/jobs/featureRewrite.ts, server/src/jobs/jobs.ts (where a job enters its proposal). Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR132. Traces to: FR132, FR105, FR106, FR116, FR128, FR66, FR67, FR125, FR131, AC130, AC131.

### Architecture

C4, C7, C16

### As-Built

- .harness/as-built/M63zg.md — RECORDED: 9 of 15 files attributed, C4 C16 observed, 6 edges, 2 claim mismatches (C7 no file changed; C16 has no Components entry, defined only in D-M36-1)

### Acceptance Criteria

- [x] **M63zg-AC1**: Server tests through POST /v1/features/{id}/try-again show that the new try of a planned job whose earlier try had owner-approved checks (FR66 or FR131's rewrite) carries the most recently approved set exactly, with their labels, makes no scenario proposal, does not wait for the owner's check approval, and starts its step definitions with a fresh 4 attempts and a fresh FR131 send-back - both with and without a try-again note, the note not reopening the checks (FR132, AC130).
- [x] **M63zg-AC2**: Server tests show the new try's request is still rewritten (FR105) and it may still ask its questions (FR66), and that when no earlier try had approved checks the new try proposes as FR66 and FR125 say (FR132, AC130).
- [x] **M63zg-AC3**: Server tests show re-plan the rest (FR106) still rewrites the checks of the jobs it replans rather than carrying an earlier try's approved checks (FR132, AC130).

### Baseline

4bbf65edf9358410febd661f83e0c880df0d306d on m63zg-retry-keeps-checks

### Evidence

Earlier handoff (2026-11-04): archived M63ze detail to `.harness/archive/M63ze.md` (milestones.md 3187 -> 3119 lines).

Tasks:
- T1 - try again carries the most recently approved checks (AC1, AC2 no-earlier-approval part). Routed Mid (sonnet), ORDINARY_IMPLEMENTATION. Attempt 3 Mid FAIL (25/0 but no assertion of the fresh 4 attempts; stale test name) -> attempt 4 Top (opus, Escalated: tier) PASS. `carried_checks` threaded retryFeatureJob -> makeJobOf -> makeJob (featureRoutes.ts) -> makeFeatureJobWithRewrite -> startFeatureJob -> createJob; proposeScenarios sets approved_scenarios from it, records `checks_carried`, queues the job. Red step exposed that a carried try's FR131 send-back was not recorded (no approved proposal to mark): fixed with `Job.carried_checks_sent_back`, read by openUntestableSendBack/usedUntestableSendBack. Verifier: exit 0, typecheck clean, 26/0, plus send-back regression (jobsUntestableSendBack, featureCheckReviewSendBack) 11/0; files allowed; Tests Weakened NO - `.harness/evidence/M63zg-T1-verifier-a4.log`. Commit ea1eab16.
- T2 - tests for AC2 rest and AC3. Cheap (haiku), BOUNDED_LOW_RISK, attempt 1 PASS. Test-only (73 lines added, 0 removed). Verifier: exit 0, 12/0 - `.harness/evidence/M63zg-T2-verifier.log`. Commit 36d01644.

- C1 (review cycle 1 finding 1) - try again carries approved checks only from tries in the current plan round. Mid (sonnet), ORDINARY_IMPLEMENTATION, attempt 3 PASS. Each `feature.replans` entry records `jobs_before` (feature.jobs length at re-plan approve, featureRoutes.ts); `approvedChecksOfEarlierTry` scans only entries at or after the latest applicable re-plan's `jobs_before` (legacy re-plans without it: 0). Tests 'M63zg-C1: a try again of a replanned job that had no approved checks of its own does not carry the checks of the pre-replan job' and 'M63zg-C1: a try again after a re-plan still carries the checks the replanned job itself had approved'. Verifier: exit 0, typecheck clean, 20/0; red confirmed by mutation (carried pre-replan checks, queued); additions only, Tests Weakened NO - `.harness/evidence/M63zg-C1-verifier.log`. Commit 2ee513b1.
- C2 (review cycle 1 finding 2) - a carried try's FR67 mislabel send-back is recorded, counted and given to the re-proposal. Mid (sonnet), ORDINARY_IMPLEMENTATION, attempt 3 PASS. `Job.carried_checks_mislabel_sent_back` (jobStore.ts) set by sendBackMislabelled when there is no approved proposal; `mislabelSendBacks(job)` read by sendBacksUsed, settledKeepsWorking and the scenario-review sent-back block; a carried send-back block in the proposal request; the owner-facing `sent_back` on the re-offered proposal falls back to the carried note when the job has no proposals. New file server/src/http/featureRetryKeepsChecksMislabel.test.ts (re-proposal carries the mislabel reasons and red-gate output; third streak stuck with "sent back 2 times"). Verifier: exit 0, typecheck clean, 29/0; red shown for both assertions by mutation; no existing test file changed - `.harness/evidence/M63zg-C2-verifier.log`. Commit 26d36877.

Per criterion (all in server/src/http/featureRetryKeepsChecks.test.ts):
- M63zg-AC1: 'M63zg-AC1:' tests - carried set toEqual the approved set with labels, proposals [], waiting_for null, queued; with a note the note reaches every call and checks stay carried; after an earlier try used its 4 attempts and its send-back, the carried try has exactly 4 step_definitions model_calls, its own one checks_sent_back_untestable event, then stuck after 4 more (8 calls, steps_tried 4).
- M63zg-AC2: 'with no earlier try approved, the new try proposes as before and waits for approval'; 'a carried new try is rewritten and asks its questions first...' (rewrite is the first call, waits for answers with no proposal, then queued with the carried set and the rewritten request).
- M63zg-AC3: 're-plan the rest on a paused job with approved checks makes a fresh proposal...' - waits for approval, 1 proposal, approved_scenarios null, no carried_checks, no checks_carried event.

Existing-test edits (AC131, owner OK 2026-11-04 "Yes, update them (Recommended)"):
- server/src/http/featureRetrySkip.test.ts "M60-AC2: try again makes a new job for the stuck planned job, from the feature branch's latest commit, and approving it moves the feature on" -> renamed "M60-AC2: try again makes a new job for the stuck planned job, from the feature branch's latest commit, keeping its approved checks (FR132), and signing it off moves the feature on"; proposal reply removed, waits for "queued" instead of "waiting_for_you", run-queue instead of runJob's approve. Other assertions unchanged. No other existing test edited.

### Validation

- For the reviewer (focused only, owner 2026-10-18; foreground, never the full server suite), ~2 min, expected 7 files all pass (T1+T2 verifiers: 26/0, 11/0, 12/0 over overlapping subsets):
  - `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/featureRetryKeepsChecks.test.ts src/http/featureRetryKeepsChecksMislabel.test.ts src/http/featureRetrySkip.test.ts src/http/featureTryAgainJobNote.test.ts src/http/featureTryAgainNote.test.ts src/http/featureReplan.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsSettledLabels.test.ts`
  - After cycle 1: 10 files (C1 verifier 20/0 over 3 files, C2 verifier 29/0 over 5 files).

### Review

Cycle 1 (2026-11-04): CHANGES REQUIRED, Scope SUBSTANTIVE - `.harness/reviews/M63zg-cycle1.md`, reviewer log `.harness/evidence/M63zg-review.log`. Findings: 1 IMPORTANT (try again of a replanned job carries the pre-replan job's approved checks), 2 IMPORTANT (a carried try's FR67 mislabel send-back is not recorded or counted).
Pre-correction: cc9a0a5c62e76d5aa24a9ef5cd26ab501af951cc
Corrections: C1 Mid (sonnet) attempt 3 PASS (2ee513b1); C2 Mid (sonnet) attempt 3 PASS (26d36877). Both findings RESOLVED.
Correction diff: `git diff cc9a0a5c62e76d5aa24a9ef5cd26ab501af951cc HEAD`. Files changed (excluding .harness/): server/src/http/featureRetryKeepsChecks.test.ts, server/src/http/featureRetryKeepsChecksMislabel.test.ts (new), server/src/http/featureRoutes.ts, server/src/jobs/featureJobs.ts, server/src/jobs/featureStore.ts, server/src/jobs/jobStore.ts, server/src/jobs/jobs.ts.
Files no finding named: server/src/jobs/featureStore.ts and server/src/http/featureRoutes.ts (C1: `jobs_before` on replans entries, recorded at re-plan approve); server/src/jobs/jobStore.ts (C2: the new Job field); server/src/http/featureRetryKeepsChecksMislabel.test.ts (C2: new test file). Each is within its finding's suggested correction but not named by file.
Cycle 2 (2026-11-04): PASS, tier Mid (sonnet, HIGHEST_TASK_MID; corrections C1, C2 both Mid), scope FULL (widened: corrections changed files no cycle-1 finding named), diff 4bbf65ed..8bb062f9, correction diff cc9a0a5c..8bb062f9. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings: 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Cycle-1 findings 1 and 2 confirmed fixed. Reviewer validation log: .harness/evidence/M63zg-review-c2.log (typecheck clean, 10 focused files 56/0; full server suite deferred to M63zh AC131).

### Review Cycles

1

### Follow-ups

- Cycle 1 C1: `feature.replans` entries stored before C1 have no `jobs_before` and count as 0, so for those old re-plans the carry scan is unbounded (old behaviour). New re-plans (e.g. M64's re-plan the rest on a32f6a77) record it.
- Cycle 1 C1 verifier: the new C1 no-carry test fails at setup (POST /v1/features 404) when run alone with `bun test -t`; it depends on file-level setup/order. Passes, and fails correctly, when the whole file runs.
- Verifier note: in the edited M60-AC2 test a stuck retry now fails by waitFor timeout rather than runJob's fast throw (diagnostics only, no assertion lost).
- Scope note for review: T1 added `Job.carried_checks_sent_back` so a carried try records its FR131 send-back; packet design guidance allowed minimal handling of stages that depend on proposals.
- Size/shape: 3 criteria (run it); shape OK (server tests through POST /v1/features/{id}/try-again and re-plan the rest). Operational signals: none.
- Ordering: Planned 2026-11-04 after requirements commit 3680f863 (FR130-FR133, AC129-AC131, AC105 amended: the M64 phone run is redone after AC129-AC131 pass, by re-plan the rest on a32f6a77) on the owner's decision 2026-11-04 "Yes, build the fixes (Recommended)"; inserted before M64 after M63zd (suffixed, not renumbered). Order M63ze (server + phone: a job whose 4 step-definition attempts all fail has its checks sent back once for a rewrite with a note the owner sees and approves, then a fresh 4 attempts; a rewritten feature check replaces the feature's saved check; FR131, AC129 part) -> M63zf (server: the provable-check rule in every checks-writing request including the send-back, the scenario review turning down checks that need a server, browser, network or person, and a copied feature check it fails going straight to M63ze's send-back; FR130, AC129 rest) -> M63zg (server: try again carries the most recently approved checks of an earlier try by code, no proposal, no approval wait, fresh 4 attempts and send-back; FR132, AC130 server part) -> M63zh (phone, with any server field it needs: each planned job shown once as its latest try, 'n earlier tries' tucked away, earlier-try banner and link, counts over latest tries; FR133, AC130 rest; then the batch's server and mobile typecheck and full suites, AC131) -> M64 (readiness re-check with the server restart AC105 says this needs, asked for with the owner's OK; step list rewritten for re-plan the rest; then the owner's phone session). The send-back comes first because it is the safety net for the failure the owner saw (job 1 stuck twice at its step definitions) and the lifecycle change most likely to be wrong; the rule then feeds it, the retry then relies on both (a fresh send-back per try), and the phone change closes the batch with the full suites, as M63zd did.
