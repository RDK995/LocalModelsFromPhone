## M51zzm — After a send-back, a "new" scenario that already passed before the work is settled as keeps working, so the label review can no longer contradict the red gate

Status: DONE

### Outcome

FR67 + FR78(A) amended, AC76 (owner decision 2026-10-22 after M51zzi try 2 (requirements Decisions, "After M51zzi try 2: the red gate settles a 'new' label that already passes"), "Let the real test decide (Recommended)", "Only the clear case (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 and FR78(A) amended and AC76 in requirements commit 91270c4). In M51zzi try 2 job 02-ts-greet-title went stuck: the scripted answer made "empty title treated as no title" a scenario the old code already passes; the FR78(A) scenario reviewer, which sees neither the code nor the send-back note (server/src/jobs/jobs.ts:2830-2834; the note goes only to the proposer, :2870-2882), demanded *new*; the FR67 red gate refused *new* because it passes before the work; after the 2 allowed send-backs (cap jobs.ts:117; send-back/stuck :1599-1647) the job went stuck (.harness/evidence/M51zzi/try2/diagnosis.md). Now, when a send-back is for a *new* scenario that passed before the work, the server itself sets that scenario's label to *keeps working* in the rewrite and keeps it for the rest of the job, matched by scenario name (a proposer label of *new* now or later is overridden by code; a reviewer objection to that label cannot change it; a dropped or renamed scenario is not locked; a rewrite left with no *new* scenario meets FR66's code refusal and is proposed again); the scenario review of each rewrite is given the sent-back note and told which labels are settled, and its label rule does not apply to them; the owner's sent-back note names each relabelled scenario and why; a failing *keeps working* scenario is still sent back with its label left to the proposer; the 2-send-back cap is unchanged. Proved offline with a scripted fake Ollama through the server API, including a replay of try 2 job 02's record. Focused tests per task (owner instruction 2026-10-18); this one-milestone batch ends with the full server suite, run as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because it changes the shared job setup code just before a live try. FR67 ownership moves here from M51zzd and FR78 from M51zzj (both DONE before this amendment). No live action, no server restart. After it is DONE, M51zzi try 3 runs under M51zzi-AC1's existing owner OK (AC76; AC72 unchanged). Signals counted for this part: none named (one subsystem server/src/jobs, 1-2 production files, ~5 worker tasks, one outcome, no live proof); not split.

Owns: FR67, FR78. Traces to: FR67, FR78, AC76.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

- .harness/as-built/M51zzm.md - RECORDED: C16 observed, 3 edges, 4/4 files attributed, no claim mismatches

### Acceptance Criteria

- [x] **M51zzm-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: after a send-back for a *new* scenario that passed before the work, the rewritten proposal carries that scenario as *keeps working* even when the proposer labels it *new*, in that rewrite and in every later rewrite of the job; a scenario the rewrite drops or renames is not locked; and a rewrite left with no *new* scenario by the relabelling is refused by code (FR66) and proposed again.
- [x] **M51zzm-AC2**: Through the server API with a scripted fake Ollama: the scenario-review request for each rewrite after a send-back contains the sent-back note and names the settled scenario, and a scenario reviewer's label objection to a settled scenario does not change its label, while the review loop and FR78's owner-sees-objection path otherwise run as before.
- [x] **M51zzm-AC3**: Through the server API with a scripted fake Ollama: the owner's sent-back note names the relabelled scenario and why; a failing *keeps working* scenario is still sent back with its label left to the proposer; and the 2-send-back cap per job is unchanged.
- [x] **M51zzm-AC4**: An offline replay of M51zzi try 2's job 02 record (`.harness/evidence/M51zzi/try2/records/02-ts-greet-title.json`) through the server API, with the fake model replying as recorded through the first send-back, shows the next approved proposal with "empty title treated as no title" labelled *keeps working*.
- [x] **M51zzm-AC5**: End of batch (M51zzm alone): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), plus typecheck; the mobile suite passes if the milestone changed mobile files.

### Baseline

6cc6b11691ea2c6b0694ad53e03094f3bb9d1898 on m51zzm-red-gate-settles-label (branched from m51zzi-try2; tree clean apart from untracked watcher scratch .harness/evidence/M51zzi/try1/.watch-seen.json, left uncommitted)

### Evidence

Task routing record:
- T0 archive settled milestones: Cheap attempt 1, BLOCKED - nothing eligible (143/147 already stubs), no change; follow-up recorded.
- T1 settle labels + review note (AC1-AC3): Mid (ORDINARY_IMPLEMENTATION) attempt 3, BLOCKED - conflicts with existing M51zza tests (escalated below). After owner option 1: packet revision 2 re-issued at Mid attempt 3 (the BLOCKED return was on the packet's own constraint, not a falsified implementation), PASS - verifier 37/0 over 7 focused files, typecheck 0, Tests Weakened NO (.harness/evidence/M51zzm-T1-verifier.log). Commit 70747ac.
- T2 replay (AC4): Mid (ORDINARY_IMPLEMENTATION) attempt 3, PASS - verifier 4/0, typecheck 0; red step run by verifier in an APFS clone with applySettledLabels made a no-op: fails at line 90, Expected keeps_working, Received new (.harness/evidence/M51zzm-T2-verifier.log). Commit bfd9163.
- T3 full suite (AC5): Cheap attempt 1, PASS - 17 foreground groups, 1469 pass / 0 fail / 0 skip, 134 files (union = find), typecheck 0; orchestrator re-tallied the 17 logs; not re-run by a verifier (the reviewer runs the whole suite once).

Per-criterion evidence:
- M51zzm-AC1: server/src/http/jobsSettledLabels.test.ts:148 (settled in rewrite and every later rewrite, persisted; renamed not locked) and :169 (no-new rewrite refused by FR66 and proposed again).
- M51zzm-AC2: jobsSettledLabels.test.ts:184 (review requests carry sent-back note, settled names, "Rule (6) does not apply"; objection cannot change settled label; owner-sees-objection path).
- M51zzm-AC3: jobsSettledLabels.test.ts:208 (owner note "The server set its label to keeps working because it passed before the work."; keeps_working_failed sent back, label left to proposer) and :226 (2-send-back cap unchanged).
- M51zzm-AC4: server/src/http/jobsSettledLabelsReplay02.test.ts "M51zzm-AC4: ..." - record calls 0-15, real red gate sends back once naming "empty title treated as no title", calls 16-19 (19 labels it new), offered proposals[1] and job.approved_scenarios label it keeps_working.
- M51zzm-AC5: .harness/evidence/M51zzm/full-suite.md (group-files-00..16, group-00..16.log, typecheck.log); mobile diff since 6cc6b11 empty, mobile suite not run.

#### Escalation

Problem:
The amended FR67 (2026-10-22) makes four existing tests in server/src/http/jobsMislabelSendBack.test.ts (M51zza) unable to pass unchanged. Their fixture proposal() has exactly one *new* scenario, "Shout at Ann" (line 94), and they script a new_passed send-back on it, then expect the same proposal() as the rewrite to reach the owner. Under the amendment the server now locks "Shout at Ann" as keeps working, the rewrite has no *new* scenario left, FR66's refusal fires three times and the job goes stuck, so the tests time out waiting for a second proposal. This is the behaviour the amendment requires, not a bug.

Requirement/milestone affected:
M51zzm (FR67 + FR78(A) amended, AC76); existing M51zza tests: "M51zza-AC3 ... fresh 4 attempts", "an attempt that fails before the red gate neither breaks nor extends a streak" (both seen failing, 240 s timeout, job stuck), plus the cancel and 3-rejection tests in the same file that reuse the same flow (not run, same fixture).

Attempts made:
1. T1 at Mid (sonnet), attempt 3: implemented settling in server/src/jobs/jobs.ts (settledKeepsWorking derived from checks_sent_back reasons with sign new_passed; applySettledLabels before checkProposal on every proposer reply; review request carries sent-back note and settled names; owner note appends why). New tests server/src/http/jobsSettledLabels.test.ts 6/6 pass; jobsSendBack, jobsRedGateLabels, jobsScenarioReview, replay 02/05 pass unchanged (26+4 pass); typecheck 0. jobsMislabelSendBack.test.ts: 2 pass, 2 fail as above. Worker returned BLOCKED rather than edit existing tests (packet forbade it).
2. Orchestrator confirmed the conflict against the test file: proposal() at lines 94-95 carries one new and one keeps_working scenario, and the send-back assertions at 136-140 are new_passed on "Shout at Ann".
The unverified T1 work is parked, not committed into the code: .harness/evidence/M51zzm/T1-attempt3-jobs.ts.patch and T1-attempt3-jobsSettledLabels.test.ts; the server tree is back at baseline.

Remaining issue:
Editing existing tests has needed the owner's OK in this project (AC60, AC62 precedents). The edit needed is to give those tests' rewrite a second *new* scenario (or use the keeps-working-fails sign) so they still test what M51zza tested; no assertion about M51zza behaviour would be removed.

Recommended decision:
Allow the edit: let jobsMislabelSendBack.test.ts's rewrite in those four tests carry an extra *new* scenario, with nothing else in their checks changed. Then the next implementation phase applies the parked patch, makes that edit, verifies, and continues with the replay (T2) and the full suite (T3).

Owner decision:
Owner decision (2026-10-22, verbatim): "Let's do 1" - option 1 as put in plain words: "Update the old drills (recommended)": in server/src/http/jobsMislabelSendBack.test.ts, the four M51zza tests' rewrite proposal gets one extra *new* scenario so it still has something to build after the relabel; nothing else they check changes. BLOCKED lifted to IN_PROGRESS. Next implementation phase: apply the parked T1 patch, make that fixture edit (only those four tests, no assertion removed), verify, then T2 (replay) and T3 (full suite). Owner was also asked whether to be re-asked before M51zzi try 3; no answer given, so M51zzi's plan stands (try 3 under existing M51zzi-AC1 OK).

### Validation

- Focused: bun test (from server/) over the new AC76 tests and replay plus the existing FR67/FR78(A) tests the change touches (server/src/http/jobsSendBack.test.ts, jobsMislabelSendBack.test.ts, jobsRedGateLabels.test.ts, jobsScenarioReview.test.ts) and bun run typecheck.
- End of batch: full server bun test as foreground groups (perl alarm under the 10-min shell cap, as M51zzl), never in the background; mobile suite only if mobile files changed.

Results (2026-10-22): focused T1 command 37/0 + typecheck 0 at 70747ac; T2 command 4/0 + typecheck 0 at bfd9163; end of batch full server suite 17 foreground groups 1469/0/0 + typecheck 0 at bfd9163.

### Review

- Cycle 1 (2026-10-22): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone 6cc6b11..cd9c22c, every criterion graded: AC1-AC5 PASS; findings 0/0/0; reviewer re-ran 3 focused files 15/0 + typecheck 0 (.harness/evidence/M51zzm-review.log); AC5 from recorded 17-group full-suite evidence (1469/0, at bfd9163, only .harness/ changed since), mobile suite correctly skipped; test edits match owner option 1 + owner OK 2026-10-22. Report: none (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-22 (owner decision 2026-10-22 after M51zzi try 2 (requirements Decisions, "After M51zzi try 2: the red gate settles a 'new' label that already passes"), "Let the real test decide (Recommended)", "Only the clear case (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 and FR78(A) amended and AC76 in requirements commit 91270c4). Size/shape: 5 criteria (run it); shape OK (exercised through a real entry point: the server API with a scripted fake Ollama). Full suite decision: run once at the end of this one-milestone batch (owner instruction 2026-10-18), because the change is in shared job setup code (FR67/FR78) and precedes a live try.
- Ordering: inserted after M51zzi try 2 and before M51zzi try 3 by the owner decision 2026-10-22 after M51zzi try 2 (requirements Decisions, "After M51zzi try 2: the red gate settles a 'new' label that already passes"), "Let the real test decide (Recommended)", "Only the clear case (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 and FR78(A) amended and AC76 in requirements commit 91270c4: M51zzm (AC76: the red gate settles a "new" label that already passes after a send-back; FR78(A) review given the sent-back note; offline replay of try 2 job 02; end-of-batch full suite) -> M51zzi try 3 under the existing stage OK (M51zzi-AC1, no cap on tries; no new owner OK required by AC76; AC72 unchanged) -> M52. One milestone, not split: one outcome, one subsystem. Same shape as M51zzl -> M51zzi try 2.
- Owner-visible note: besides the agreed extra *new* scenario, T1 changed one scripted fake-model reply in the M51zza-AC3 "fresh 4 attempts" test (jobsMislabelSendBack.test.ts: final step-definition reply `good` -> `goodAfterSendBack`) because "Shout at Ann" is now keeps working and must pass at the red gate; no assertion, timeout or other test changed. Reviewer/owner to confirm it sits within option 1 ("Let's do 1"). **Owner OK 2026-10-22: "Yes, that's fine"** - extra fixture reply change accepted.
- jobsSettledLabelsReplay02.test.ts serves a passing scenario review after the recorded rewrite (the record's call 20 was a failing review) and does not assert pre-send-back red-gate/step-definition counts as the older jobsMislabelReplay02 does; both are after/outside AC4's "as recorded through the first send-back" span.
