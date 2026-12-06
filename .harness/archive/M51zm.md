## M51zm — The live-run tooling answers a library-step request as scripted, keeps every model call's full request, and tells an allowed replacement from a forbidden library change

Status: DONE

### Outcome

AC56 preparation (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC56, AC54). The run-8 diagnosis found the model request bodies missing from the job records; AC56 requires the full request as well as the reply of every model call. The live-run driver (server/scripts/m51-live-jobs.ts, which already has --only) answers a library-step replacement request as its job spec says, and job 02's spec (.harness/evidence/M51/jobs/02-ts-greet-title.json) allows one; each model call in the job record keeps the full request it sent as well as its reply; the branch-check script (server/scripts/m51-branch-checks.sh) reports an FR84-allowed replacement as allowed and any other library step change as forbidden. Fifth of seven milestones from that decision. Signals counted for this part: one, seam-checked: MULTIPLE_OUTCOMES within one purpose (the evidence AC56 grades on); about 4-5 files; about 3 worker tasks; no live proof; not split. Offline only.

Owns: none owned. Traces to: AC56, AC54, FR84.

### Architecture

C16 (jobs and projects, D-M36-1); evidence tooling under server/scripts (no architecture component)

### As-Built

- `.harness/as-built/M51zm.md` — RECORDED: 8/8 files attributed; components C16, NEW-evidence-tooling (context C4, C7); 6 edges; 2 claim mismatches (evidence tooling has no agreed C-id; C16 defined only in D-M36-1, not a ## Components heading)

### Acceptance Criteria

- [x] **M51zm-AC1**: Through the server API with a scripted fake Ollama, every model call in a job's record holds the full request it sent (messages and options) as well as its reply.
- [x] **M51zm-AC2**: In the driver's tests against a server with a scripted fake Ollama, a job spec's answer for a library-step replacement request (allow or refuse) is given when the job pauses for one; the job 02 spec allows it, and `--only 02-ts-greet-title` runs that job alone.
- [x] **M51zm-AC3**: In the branch-check script's tests on fixture repositories, a library step-definition change recorded as an FR84-allowed replacement is reported as allowed, and any other change to a library step file is reported as FROZEN-CHANGE.
- [x] **M51zm-AC4**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

f91bc247641c723bda4e7205c763093565eb8b13 on m51zm-live-run-tooling

### Evidence

- T1 — full request on every model call record                 Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (verifier PASS) — 7bf6927
- T2 — driver answers library-step request; job 02 allows it     Cheap (BOUNDED_LOW_RISK), attempt 1, PASS (verifier PASS) — 5dcad21
- T3 — branch-check ALLOWED-REPLACEMENT vs FROZEN-CHANGE         Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (verifier PASS) — a5d6da6

- M51zm-AC1: server/src/http/jobsModelCallRequest.test.ts 'M51zm-AC1: every call's record holds the messages and options it sent, whole, next to its reply' (job run to ready_for_sign_off with a capturing fake Ollama; record count == captured count; each request deep-equals the captured one; >4000-char message stored whole; invalid-outcome call holds its request; reply present). 10/10 model_calls.push sites carry requestRecord(sink) (.harness/evidence/M51zm-T1-verifier.log).
- M51zm-AC2: server/scripts/m51-live-jobs.test.ts: allow (record library_step_requests[0].decision.kind 'allow' + driver log line, no driver failure), refuse, absent field -> refuse, job 02 spec in the real jobs directory loads alone with library_step_decision 'allow', 'only runs the named job alone through runAll'; CLI --only feeds runAll's only (read) (.harness/evidence/M51zm-T2-verifier.log).
- M51zm-AC3: server/scripts/m51-branch-checks.test.ts describe 'm51-branch-checks.sh FR84 allowed replacement (M51zm)': allowed -> ALLOWED-REPLACEMENT ... FR84 request 1 and OK line; refused, no request, other where, hash mismatch, non-lock commit -> FROZEN-CHANGE; allowed then later modify -> ALLOWED-REPLACEMENT + FROZEN-CHANGE (.harness/evidence/M51zm-T3-verifier.log).
- M51zm-AC4: Focused (verifiers): T1 7 files 54 pass / 0 fail; T2 scripts/m51-live-jobs.test.ts 17/0; T3 scripts/m51-branch-checks.test.ts 30/0; bun run typecheck exit 0 (T1, T2 verifiers). Existing test files unchanged except additions-only appends in the two script test files. Full suite not run (owner instruction).

### Validation

- `cd server && bun test src/http/jobsModelCallRequest.test.ts src/http/jobs.test.ts src/http/jobsAllowList.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsRedGate.test.ts src/http/jobsCoderModel.test.ts` — PASS 54/0 (verifier), ~150 s, run in the foreground (.harness/evidence/M51zm-T1-verifier.log)
- `cd server && bun test scripts/m51-live-jobs.test.ts scripts/m51-branch-checks.test.ts` — PASS (verifiers: 17/0 and 30/0, run separately) (.harness/evidence/M51zm-T2-verifier.log)
- `cd server && bun run typecheck` — PASS exit 0 (verifier) (.harness/evidence/M51zm-T2-verifier.log)
- `full server bun test` — NOT RUN - owner instruction 2026-10-18 (M51zm-AC4); full suite runs once in M51zo-AC4

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (ORDINARY_IMPLEMENTATION), diff f91bc24..ce248fe, whole milestone; per-criterion AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran 3 focused files 49 pass 0 fail and server typecheck clean; full suite not run (owner instruction 2026-10-18, runs in M51zo-AC4). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 4 criteria (run it); shape OK (AC1 through the server API; AC2 through the driver's command line; AC3 through the script's command line); part 5 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
- Model-call requests are stored whole on every record; with long task loops a job record may grow to several MB. Watch the record size in M51zn's live run.
- Replies keep the existing 4000-char clip (MODEL_REPLY_CLIP_CHARS) for most steps; only requests were made whole. If AC56 grading needs whole replies too, that is a separate change.
- Branch-check FR84 negative tests assert a FROZEN-CHANGE count of 1 rather than matching the path (equivalent in the fixture, weaker than a path match).
- Pre-existing (carried from M51zl): server/src/http/jobsSignOffApprove.test.ts M41-AC2 times out at 240 s; needs its own look before the M51zo-AC4 full suite.
