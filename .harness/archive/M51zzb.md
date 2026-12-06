## M51zzb — On the phone a sent-back proposal shows why its checks were sent back, and approve or reject works as before

Status: DONE

### Outcome

FR67 amended (phone part) (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa; "the phone shows a sent-back note with the re-offered proposal", made by Claude in that decision). After M51zza: when the open proposal carries the sent-back note, the job screen shows a short heading saying the checks were sent back and why, with one line per scenario naming it and what happened, together with the re-offered proposal, in the style of the existing review objection (mobile/src/ui/jobsScreen.ts pendingProposal :189-235, reviewObjection :242-249; mobile/src/app/job/[id].tsx :321-332); nothing extra is shown for a proposal that was not sent back; approve, reject and the reject note work as before. Also the end-of-batch full suite (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). FR67 ownership moves here from M39 (DONE before the amendment), the last part of the amendment, as FR84 is owned by M51zo. No live action. Third of four milestones from that decision. Signals counted for this part: none named (one subsystem C1 reading the M51zza field, about 2 production files, 2-3 worker tasks, no live proof); not split.

Owns: FR67. Traces to: FR67, AC65.

### Architecture

C1 (phone app job screen); reads the C16 job API field added in M51zza

### As-Built

.harness/as-built/M51zzb.md — RECORDED: 8 of 8 files attributed, components C1, C16, NEW-review-bench, 1 edge; 3 claim mismatches (sent_back added to shared/api.ts here, not M51zza; C16 changed but named only as a field source; review-bench test not claimed)

### Acceptance Criteria

- [x] **M51zzb-AC1**: Mobile unit tests (mobile/src/ui/jobsScreen.test.ts) show that an open proposal carrying the sent-back note yields a heading saying the checks were sent back and one line per scenario naming it and what happened, that a proposal without the note yields none, and that the existing review-objection model is unchanged. These tests fail on the code at c1a14fa.
- [x] **M51zzb-AC2**: The job screen (mobile/src/app/job/[id].tsx) renders the sent-back note with the re-offered proposal, above Approve and Reject (testID job-sent-back-note), and Approve, Reject and the reject note are unchanged, shown by the mobile test suite's route checks; the mobile test suite and typecheck pass.
- [x] **M51zzb-AC3**: End of batch (owner instruction 2026-10-18): the full server `bun test` runs once, in foreground groups each under the 10-minute shell limit (never backgrounded), with every test passing, and the full mobile test suite passes; the group commands, counts and exit statuses are saved under `.harness/evidence/M51zzb/`.

### Baseline

8e4dab933a30e432c68b6ead26d9af8a813c27dd on m51zzb-phone-sent-back-note

### Evidence

Phase handoff (CONTINUE) 2026-10-20, implementation phase 1:
- T1 (AC1, AC2) Cheap, attempt 1, PASS — verifier: focused mobile 72/0, full mobile 1028/0, mobile + server typecheck exit 0, test diffs additions only; commit 82fb1eb (.harness/evidence/M51zzb-T1-verifier.log).
- T2 (AC3) Cheap, attempt 1 — full run on 82fb1eb, 16 foreground groups: server 1411 pass / 2 fail (scripts/m51-live-jobs.test.ts, scripts/review-bench.test.ts, both fail alone too); mobile 1028/0; typechecks 0 (.harness/evidence/M51zzb/full-suite-summary.md). AC3 not met; not yet verifier-checked; to be re-run after T3.
- Remaining: T3 (Top, packet .harness/tasks/M51zzb-T3.md) diagnose and fix the two failures, verify, commit; then re-run T2 (packet unchanged) and verify; then Validation and REVIEW.

Continuation 1 (BLOCKED) 2026-10-20:
- T3 (cause of the 2 failures) Top, attempt 4 (routed Top: AMBIGUOUS, unclear bug), BLOCKED, no code change. Bisect in a scratchpad worktree (removed): ab8e84e 28 pass / 0 fail exit 0; 3bfc5e8 (M51zw T1, AC62) 26 pass / 2 fail exit 1, same two tests. Cause: AC62's new-step character check, server/src/jobs/scenarios.ts validateStep :215-221, scans the whole new_step including quoted text. scripts/m51-live-jobs.test.ts:215 proposes new_step `the greeting shouts "src/greet.ts"` (refused for `/`, so the driver's file-path rejection is never reached: "approved" not "rejected"); scripts/fixtures/review-holdout/bad/h01-py-shout.json proposes `context.result = shout(context.words)` (refused for `(` before any scenario review: 0 reviews). Orchestrator read AC62 (requirements.md:1195-1209), validateStep and both inputs directly; the diagnosis stands. Not caused by this batch (M51zz, M51zza, M51zzb T1). .harness/evidence/M51zzb/T3-diagnosis.log.
- AC1, AC2: met by T1 (82fb1eb), awaiting review. AC3: not met (2 failing server tests), blocked on the decision below.

Continuation 2 (IN_PROGRESS) 2026-10-20:
- BLOCKED lifted 2026-10-20 (continuation 2): owner decision recorded and AGREED as the AC62 amendment in requirements commit 2c0229c ((a) text between a pair of double quotes is not checked by the plain-words rule; (b) server/scripts/review-bench.test.ts may count a plain-words refusal as caught, fixture h01-py-shout unchanged). Escalation resolved; the fix is T4.
- T4 (AC3 prerequisite: amended AC62 (a) quoted text not checked, (b) review-bench counts a plain-words refusal as caught) Mid, attempt 3 (routed Mid: ORDINARY_IMPLEMENTATION), PASS — verifier: focused 82/0, m51-live-jobs.test.ts 17/0 (unchanged), review-bench.test.ts 11/0 (only the allowed edit), typecheck exit 0, red on 2c0229c 0/5; fixture h01-py-shout unchanged (.harness/evidence/M51zzb-T4-verifier.log).
- T2 (AC3) Cheap, attempt 2 (re-run after T4, commit ea6a384), PASS — 127 server files in 16 foreground groups (max 204 s): 1418 pass / 0 fail; mobile 1028/0; server + mobile typecheck exit 0. Verifier: file list rediscovered identical, group logs sum to 1418/0, group 01 re-run 153/0 exit 0, group 14 +5 = T4's new tests (.harness/evidence/M51zzb/run2/full-suite-summary.md, .harness/evidence/M51zzb-T2-verifier.log). Run 1's failing logs kept one level up.
- AC1, AC2: T1 (82fb1eb). AC3: T2 attempt 2. All three await review.

### Validation

- `cd server && perl -e 'alarm shift; exec @ARGV' 570 bun test <group files>` — 16 foreground groups of <=8 files from .harness/evidence/M51zzb/run2/server-suite-files.txt; on ea6a384 1418 pass / 0 fail, every group exit 0, max 204 s (.harness/evidence/M51zzb/run2/full-suite-summary.md)
- `cd mobile && perl -e 'alarm shift; exec @ARGV' 570 bun test` — 1028 pass / 0 fail, exit 0
- `cd server && bun run typecheck; cd mobile && bun run typecheck` — both exit 0
- Focused for T4: `cd server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalPlainWords.test.ts src/http/jobsProposalRetryFixes.test.ts scripts/m51-live-jobs.test.ts scripts/review-bench.test.ts` — 82/0 + 17/0 + 11/0
- Focused for T1: `cd mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts` — 72/0

### Review

- Cycle 1 (2026-10-20): PASS, whole milestone 8e4dab9..06544c4, every criterion PASS (AC1-AC3); findings 0/0/0. Tier Mid / sonnet (T1 Cheap, T4 Mid, T2 Cheap; T3 Top made no code change). Reviewer re-ran full mobile 1028/0, both typechecks 0, m51-live-jobs + review-bench + scenarios tests 95/0; full server suite credited from run2 group logs. No report file (PASS). Noted, not a finding: the review-bench skip matches any refused proposal call, not only the final one; no current variant affected.

### Review Cycles

0

### Follow-ups

- T4 review-bench edit (verifier observation): the skip predicate checks whether any proposal call in the job record was refused by the plain-words rule, not only the final one; with fixed fixture replays a refused proposal is refused on every attempt, so no current variant is known to be affected. Reviewer to judge.
- Prettier: the four changed mobile files and shared/api.ts were already not prettier-clean at 8e4dab9, and T1's new lines are not prettier-clean either; eslint on jobsScreens.structure.test.ts has 14 pre-existing doublequote errors (unchanged count). Separate format cleanup if wanted.
- Archived M51zz and M51zy (DEFERRED, settled by owner decision) detail to `.harness/archive/M51zz.md` and `.harness/archive/M51zy.md` at continuation 1 (milestones.md 1906 -> 1804 lines: 60 + 66 section lines out, two 12-line stubs in; archives 59 and 65 lines without the trailing blank). Nothing else archivable: the rest are stubs, M51zza is the most recently settled, M52 is BLOCKED.
- Process gap: M51zw (AC62) changed checkProposal with focused tests only, so two script tests outside its subset broke unseen until this end-of-batch run. Consider adding scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts to the focused subset for any change to server/src/jobs/scenarios.ts.
- BLOCKED for the owner (2026-10-20, continuation 1, after T3). Human Escalation Contract:
  Problem: M51zzb-AC3 needs every server test passing. Two script tests fail, both since 3bfc5e8 (M51zw T1, AC62: checkProposal refuses ( ) { } / \ in a new step), not because of this batch. Making them pass needs either an edit to existing tests, which AC62 limits to one named test (jobsProposalRetryFixes.test.ts), or a change to how the AC62 rule treats quoted text; both are requirements decisions.
  Requirement/milestone affected: AC62 (requirements.md:1195-1209, "Double-quoted values stay allowed", "This is the one allowed edit to an existing test"), AC65 ("existing tests in the touched areas still pass"), M51zzb-AC3; server/scripts/m51-live-jobs.test.ts, server/scripts/review-bench.test.ts with fixture scripts/fixtures/review-holdout/bad/h01-py-shout.json, server/src/jobs/scenarios.ts validateStep.
  Attempts made: 1. T2 full suite on 82fb1eb: server 1411 pass / 2 fail, both fail alone too; mobile 1028/0; typechecks 0. 2. T3 Top (opus) diagnosis: bisect ab8e84e green, 3bfc5e8 red with the same two tests; causes identified (Evidence above); no change made, by the packet rule that test edits need requirement backing. 3. Orchestrator checked AC62's wording and the code: test 2's `shout(context.words)` is exactly what AC62 forbids, so only a test/fixture edit fixes it; test 1's `"src/greet.ts"` hinges on whether a slash inside double quotes is allowed.
  Remaining issue: (i) does "Double-quoted values stay allowed" cover special characters inside the quotes? (ii) may the h01-py-shout bad fixture (and, if (i) is no, the m51-live-jobs test's first proposal) be edited as further allowed edits to existing tests?
  Recommended decision: (i) yes - inside double quotes the text becomes a {string} value, not part of the step pattern, so it is harmless to Cucumber/behave; change validateStep to ignore quoted text (fixes test 1, no test edit). (ii) allow one more existing-test edit: the h01-py-shout bad fixture's new step gets plain words (for example `the words are shouted`) so it still reaches the scenario review it is meant for (fixes test 2). Record as an AC62 amendment; then one Mid worker task for both, then re-run T2 (full suite), then REVIEW.
- Planning note: Planned 2026-10-20 (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). Size/shape: 3 criteria (run it); shape OK (the phone job screen through the mobile test suite, as M51zo and M51zv). Part 3 of the four-way plan split; carries the end-of-batch full suite.
- Ordering: inserted after M51zy and before M52 by the owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa: M51zz (AC65 (a), FR68 amended: 3 plan attempts and a planning request that names every approved scenario with the coverage rule; replay of M51zy job 01) -> M51zza (AC65 (b)-(d), FR67 amended, server: a scenario shown mislabelled on two red-gate runs in a row sends the job back to the proposer, the rewrite goes to the owner again with a sent-back note, at most 2 send-backs; replays of M51zy jobs 02 and 05) -> M51zzb (FR67 amended, phone: the sent-back note is shown with the re-offered proposal; end-of-batch full suite) -> M51zzc (AC66: six-job re-run once, with a fresh owner OK, AC52's bar unchanged; job 01, send-backs and plan attempts recorded) -> M52, which starts only after AC66 passes (M51zzc DONE) or the owner decides otherwise; AC66 replaces AC64 (M51zy, DEFERRED) as M52's gate. Split on MULTIPLE_OUTCOMES (the planner fix and the mislabel send-back are independently demonstrable, and so are the phone note and the live run), CONCURRENCY_LIFECYCLE (the send-back adds a job lifecycle transition, red gate back to the proposer and the owner) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live run). FR68 ownership moves from M43 to M51zz and FR67 ownership from M39 to M51zzb (both DONE before the amendment), as FR78 moved to M51t. Same shape as M51zw -> M51zx -> M51zy.
