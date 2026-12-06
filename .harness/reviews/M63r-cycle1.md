# M63r review, cycle 1

Verdict: CHANGES REQUIRED
Diff: git diff c5a9bf4b HEAD (branch m63r-feature-live-words, HEAD 5a3f6d4a)
Full server suite not run: owner rule 2026-10-18 (focused tests per milestone; full suite at batch end, M63t, AC121).

Validation: focused chain (9 files) 38 pass 0 fail, tsc clean -> .harness/evidence/M63r-review.log. AC121: only new *.test.ts files in diff (no M status).

Acceptance Criterion: M63r-AC1
Implementation Evidence: server/src/jobs/jobs.ts chatLogged (featureId -> FeatureLiveWords start/update/finish; content return unchanged); featureModelChat request unchanged; all 5 deps.chat call sites pass id (featureQuestions.ts 231, featurePlan.ts 496/576/642, featureRewrite.ts 96).
Test Evidence: server/src/http/featureStream.test.ts (chunked vs unchunked same questions + identical request body; 3 unusable -> same pause; mid-stream break vs HTTP 500 same single request/pause fields); server/src/jobs/featureLiveWords.test.ts.
Result: PASS

Acceptance Criterion: M63r-AC2
Implementation Evidence: server/src/http/featureRoutes.ts GET /v1/features/{id}/live (call -> job -> waiting), waitingSentence, liveJobIdOf; shared/api.ts FeatureLiveView.
Test Evidence: server/src/http/featureLiveRoute.test.ts (call words grow across gated chunks; kind job with job_id for held job questions call and running job call; "Waiting for you"; "Waiting for the Mac"; stopped; 404).
Result: PASS

Acceptance Criterion: M63r-AC4
Implementation Evidence: server/src/jobs/liveWords.ts FeatureLiveWords (Map only); jobs.ts chatLogged keeps thinking in a local string; no store writes added.
Test Evidence: server/src/http/featureLiveDisk.test.ts (no file under data dir contains distinctive thinking; record keys equal unstreamed call's).
Result: PASS

Finding 1
Severity: IMPORTANT
Problem: While a feature is "running" and its current job has no model call in flight, the live route always says "Job N is starting", whatever the job is doing. A job waiting for the owner (its questions, or its sign-off/approval in state waiting_for_you), a job queued behind another, or a job running non-model steps (checks, commits) all read "Job N is starting". waitingSentence never looks at the job's state.
Evidence: server/src/http/featureRoutes.ts waitingSentence, case "running" (`feature.current_job ? \`Job ${feature.current_job} is starting\` : "The job is starting"`); GET /v1/features/{id}/live handler falls through to it whenever jobWords is not in_flight. featureLiveRoute.test.ts reaches the job's waiting_for_you sign-off (`until(readJob, (j) => j.state === "waiting_for_you", ...)`) but never reads /live there.
Why it matters: FR117 says that between calls the live part "says in plain words what is happening, including 'Waiting for you'". During a feature job the commonest between-calls moment is the job waiting for the owner's answer or approval; telling the owner the job "is starting" hides that the feature is blocked on them - the exact confusion FR117 was raised to fix.
Suggested correction: In the running branch, read the current job (jobService.get(jobId)) and choose the sentence from its state: waiting for the owner -> "Waiting for you"; queued/approved not yet started -> e.g. "Job N is waiting to start"; running with no call in flight -> e.g. "Job N is running"; otherwise keep the current fallback. Add a featureLiveRoute.test.ts assertion that /live reads "Waiting for you" while the feature's job is at waiting_for_you.

Acceptance Criterion: M63r-AC3
Implementation Evidence: server/src/jobs/featureCommentary.ts featureCommentary (pure function of Feature, no model call); featureRoutes.ts GET /v1/features/{id}/commentary; shared/api.ts FeatureCommentaryResponse.
Test Evidence: server/src/jobs/featureCommentary.test.ts (exact 35-line rich record newest first + other endings + old record); server/src/http/featureCommentaryRoute.test.ts (HTTP, equals featureCommentary(stored), order, 404).
Result: PASS

Finding 2
Severity: OPTIONAL
Problem: The last assertion of the AC4 disk test is vacuous: after the call the route is in kind "waiting", whose thinking is always "", so `expect(after.thinking).toBe("")` proves nothing about memory; its comment claims the words "did pass through memory".
Evidence: server/src/http/featureLiveDisk.test.ts, final lines of the M63r-AC4 test (`const after = ... /live`; `expect(after.thinking).toBe("")`).
Why it matters: A misleading assertion reads as coverage that is not there.
Suggested correction: Drop the assertion, or replace it with a direct check that the service still holds the thinking in memory (e.g. via buildJobRoutes' service.featureLiveWords(id).thinking containing "zq-distinctive-thinking").

Architecture: no drift (C16 owns buffer/commentary in server/src/jobs, C4 routes in featureRoutes.ts, shapes in shared/api.ts, per D-M53-1/D-M54-1).

## Summary

Per-criterion: M63r-AC1=PASS; M63r-AC2=PASS; M63r-AC3=PASS; M63r-AC4=PASS
Findings: 0 BLOCKER, 1 IMPORTANT, 1 OPTIONAL
Scope: SUBSTANTIVE (production change to server/src/http/featureRoutes.ts plus a test)
