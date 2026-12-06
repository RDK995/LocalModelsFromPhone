# M51 series audit (M51, M51a ... M51zzs)

Auditor: fresh, read-only, 2026-10-24. Repository HEAD at audit: 539c394 (M51zzs DONE) on
m51zzs-library-step-pattern-request. No file except this report was changed, and no tests or
live jobs were run.

Sources:
- `.harness/requirements.md`: FR62-FR87, AC50-AC78 and the Decisions from 2026-10-13 to 2026-10-23.
- `.harness/milestones.md` and `.harness/archive/M51*.md`.
- `.harness/evidence/M51*/`: the run 6-8 diagnoses, the M51zy diagnosis, and the M51zzi try 1-8 diagnoses and results.
- 582 commits with M51 in the message (`git log --grep=M51`).
- The diff `fb2bb72..HEAD` of `server/src/jobs/` and `server/src/http/`.

## Overall verdict: MOSTLY coherent, but NOT yet hardening

1. **Consistent direction: yes.** Every milestone pushes the same way:
   - more checks before the tests are locked;
   - a way back when a locked test turns out to be wrong;
   - truer feedback to the model;
   - records complete enough to diagnose a failure.

   Every reversal I found was deliberate and written down, with an owner decision and an amendment:
   - the attempt and plan caps were raised;
   - the review seed changed from "same every time" to "different on a re-ask";
   - thinking was switched off, which made M51h moot;
   - M51zk's "unused step costs an attempt" was reversed by M51zzs.

   No later milestone silently undoes an earlier one.
2. **Genuine hardening: weak.** Since run 9 the six-job runs have stayed flat at about 4 of 5 possible jobs ready, while about 25 fix milestones were added (M51zq-M51zzs).
   - The pass rate per job is about 78%, with no upward trend.
   - None of the 12 completed runs reached 5/5.
   - Most fixes are narrow code refusals or wording for one observed bad shape: braces, brackets, an extra parameter, a leftover test file, a pattern-form name. They are not general properties.
   - The same failure types keep coming back in new forms (section B).
3. **No overwriting or contradiction: mostly.** Nothing is double-counted.
   - Some newer mechanisms clash at their edges with older ones (findings 1-4).
   - The written requirements are now out of step with the record in one place (finding 6).
   - The test suite has been bent so that new rungs on the retry ladder ("rungs") do not fire, rather than kept proving the old behaviour (finding 7).

## A. Findings, ranked

Severity: HIGH means it affects the direction or the outcome of the live runs. MEDIUM is a real conflict or gap in code or rules. LOW is a smaller inconsistency.

### 1. HIGH: the fixes have not moved the pass rate, and the commonest failure type is still fixed one case at a time

- **Evidence:**
  - `.harness/evidence/M51zzi/try1..8/results.md` and `diagnosis.md`.
  - `.harness/evidence/M51/run6-8-diagnosis/diagnosis.md`.
  - milestones.md, M51zzi section: "job 02 8 ready of 12, job 05 8 ready of 10".
- **Pass rate:** from run 9 to try 8 the runs read 4/5, 4/5, 2/5, 4/5, 3/5, 2/2 (try 1, cut short), 4/5, 3/5, 4/5, 4/5, 4/5, 3/5, 4/5.
- **Locked checks that no correct code can pass** happened about 9 times:
  - run 6 job 02;
  - run 7 jobs 01, 02 and 06;
  - run 8 job 02;
  - M51zzc job 01;
  - try 7 jobs 02 and 05;
  - try 8 job 05.
- Each was fixed by a separate milestone: M51zd, zf, zj, zk-zm, zzd, zzq, zzr, zzs. Run 8's own diagnosis says "M51zd removed run 7's 02 When variant and exposed the Then variant".
- **Fixes have caused the next failure:**
  - M51zj led to the run 9 job 06 dead end, which led to M51zq, then try 6, then M51zzp.
  - M51ze led to run 8 job 04.
- **Single-job runs pass 7 of 7**, but that does not carry over to the six-job runs.

### 2. MEDIUM-HIGH: "model variance" was used as a holding verdict and later turned out to be real defects

- **Job 04:** after M51zzf it got no diagnosis. Try 3 called it MODEL_VARIANCE. Try 4 found "the split for this job is deterministically dead ... 3 of 3 splits ended stuck" (try3/diagnosis.md:106 against try4/diagnosis.md:144-151), which led to M51zzn.
- **Job 06:** called variance in try 3, then a gap in try 6 (try3:205 against try6:106), which led to M51zzp.
- **M51zy:** "all three = AI variance", yet the mislabel type came back in try 2 and needed a requirement change (M51zzm).
- **M51zzc job 01:** logged only as a follow-up. It was an unpassable frozen check (M51zzd).
- **Still open:**
  - Try 5 job 02 (`{string}` against unquoted words, called variance) belongs to a recurring type and has not been revisited.
  - Try 3's two follow-ups are unfixed: commands are split on spaces so quotes stay literal, and a split task's test command is never checked for whether it can pass (try3/diagnosis.md:117-120).

### 3. MEDIUM: the locked-check send-back (M51zzq) quietly undoes an owner-allowed library-step replacement (M51zl, FR84)

Confirmed from the code; no test covers it.

1. `sendBackLockedChecks` resets the branch to the job's starting commit (jobs.ts:2097, :2116). This restores the old library step file that the owner had allowed to be replaced.
2. The files to rewrite come from the frozen commit's changed paths (jobs.ts:2105). Those include the replaced library file, and `rewriteSection` says "they were removed; write their replacements" (jobs.ts:280).
3. Writing that path is refused as an existing frozen library file (`stepDefinitions.ts:91-92`, `preJob.has(path)`). That costs one of the 4 attempts.
4. `applied` starts empty again (jobs.ts:1386). The earlier allowed request still counts toward FR84's 2 (jobs.ts:1487).
5. The job record still shows the replacement as allowed. FR67's 2026-10-23 amendment never mentions FR84.

### 4. MEDIUM: two parsers for "which scenario failed", and the older one cannot read cucumber-js

Confirmed.

- `taskChecks.ts:96-105` (`failingScenarios`) only matches `N) Scenario: name`. cucumber-js prints `1) name # file:line`, so for a TypeScript task with several scenarios it returns `[]`.
- M51zzq worked around this only for its own rung (`failedScenarioNames`, jobs.ts:266-270).
- FR71's older stop for "the same scenario failing in 3 different tasks" (jobs.ts:2002-2010) still reads `result.scenarios`, so for such tasks it probably never fires.
- This fixed the symptom for one caller, not at the source.

### 5. MEDIUM: start-over against the owner's sign-off send-back round (FR72)

Confirmed in code; the missing rule is suspected.

- The locked-check start-over resets to the job's starting commit even in a round where the owner sent the work back with a note. That throws away work the owner already reviewed.
- Planning then still says "plan the further changes they ask for" (jobs.ts:1895-1898).
- Neither FR67 nor FR71 covers this case.

### 6. MEDIUM: the written rule for editing old tests has fallen behind practice

- AC62 (requirements.md:1295) still says "These two are the only allowed edits to existing tests."
- Five later owner-approved edits are recorded only in milestones.md and the archive, "against AC62's list": M51zzm 70747ac, M51zzq dee35a4, M51zzr 05a1b47, M51zzr a8a41cf (4 files), and M51zzs 7918ad5.
- requirements.md never names those test files.
- After AC62 two milestones still changed old assertions without asking: M51zz b32ef4f (plan attempts 2 to 3) and M51zzj c8ce4a4 / c961897 (re-ask seeds).
- In total: about 208 edits to existing test files, about 79 of them real (not bulk switch-offs), about 25 changing an assertion or scripted reply, and 10 file edits covered by 7 owner decisions.

### 7. MEDIUM: old ladder tests were bent so the new rung does not fire

- M51zzq and M51zzr injected a `const n: number = name;` type error into one scripted attempt. This is in jobsLadder.test.ts:145-153, jobsModelReplies.test.ts:202, jobsThinkingOff.test.ts:133 and m51-live-jobs.test.ts:249-268.
- So the M45-AC1, M51g-AC1 and M51r-AC1 tests now prove a ladder for a type-error failure, not for a scenario that keeps failing.
- The requirement itself was narrowed partly to keep this working. The 2026-10-23 decision says the different-check rule "keeps the rule narrow; M51zzq's owner-approved edit to the M45 ladder test relies on it" (requirements.md:2351-2363).
- A rule shaped to suit a test fixture is a smell.
- Every new rung will need the same patching.
- The split and the owner question after repeated scenario failures are now proved only once the send-back cap is spent (jobsLockedCheckSendBack.test.ts:306, :326).

### 8. MEDIUM: M51zzs changes FR84's counting without amending FR84, and treats two similar mistakes differently

Confirmed. Commits 7918ad5 and 35afd50.

- **The counting:**
  - An unused-step request is now refused at no cost but counts toward the 2 per job (jobs.ts:1461-1487). The code tells it apart by `where === ""` (jobStore.ts:147).
  - Two badly named requests can therefore use up the allowance without the owner ever being asked.
  - A correct third request is then refused with "this job has used them" (jobs.ts:126), which is untrue from the owner's view.
  - The test jobsLibraryStepPattern.test.ts:190-205 pins this behaviour.
- **The two mistakes:**
  - A request for a used step that has no library definition still costs an FR67 attempt (jobs.ts:1452). FR84 says "Asking uses none of FR67's attempts" and draws no line between the two.
  - The try 8 problem (a wrongly named request using up attempts) is therefore still possible through that second path.
- M51zzs is recorded as a "fix within the agreed requirements"; the counting is a new reading of FR84, set at planning time in M51zzs-AC2.

### 9. MEDIUM: the trimmed failure output has been patched three times

- M51zf, M51zzo and M51zzr each fixed it.
- `trimOutput.ts` keeps only lines that match known patterns, so every new tool output format loses information until a live run exposes it.
- The model is told less than the truth by design. The root fix is to keep more by default and trim by size.

### 10. MEDIUM: model churn while prompt fixes are tuned to one model

- The job model was qwen3.6 until run 5. M51r (FR81, 2026-10-13) switched it to qwen3-coder-next. The owner has now decided (2026-10-24) to switch back before try 9, and FR81 is not yet amended.
- About 11 of the fixes are wording or example fixes tuned against qwen3-coder-next: M51c, j, t, v, zb, zd, zi, zq, zzp, zzr, and part of zz.
- FR81's "no thinking mode, so the second retry is a fresh conversation" and M51h's handling of thinking turns both rest on the current model.
- The switch is a recorded owner decision, but it resets the evidence base. The six-job pass history does not carry over.

### 11. LOW-MEDIUM: the driver is a more lenient owner than a real one

- `server/scripts/m51-live-jobs.ts:234-244` approves proposals that carry a reviewer objection (M51zy/diagnosis.md:258-259).
- Live results therefore include jobs a real owner might have stopped. Some stuck jobs started from checks the reviewer had already flagged.

### 12. LOW-MEDIUM: the setup-limit exemption during a rewrite is partial

- `writeAndProveChecks` skips FR87 when `rewrite` is set (jobs.ts:1422, :1427, :1553, :1696).
- The step-definition review still checks the setup limit with no rewrite flag (jobs.ts:3015, :3024, :3051).
- In an edge case a working job could be stopped as "Setup took longer than 30 minutes" after planning.
- Also, FR82 says swap time does not count toward FR71's budget, but during a rewrite it does, because the start time is carried over (jobs.ts:1811).

### 13. LOW: smaller inconsistencies (all confirmed unless marked)

- **Time budget:** resuming an interrupted rewrite restarts the budget (jobs.ts:2172), although FR67 says it is not reset. Every resume already restarts it, which is older than M51.
- **No send-back after a stuck rewrite:** a job that goes stuck during a rewrite has `frozen_checks = null` (jobs.ts:2130), so FR71's "send back with a note" from stuck is refused (jobs.ts:763). Only throw-away remains.
- **History lost on start-over:**
  - `ctx.steps` and the 3-task counter reset (jobs.ts:1811), so the stuck screen's "what was tried" loses everything before the send-back.
  - Only `locked_check_send_backs` keeps that history.
- **Wrong refusal message:**
  - The 3-replies-per-attempt library cap (jobs.ts:1446-1449) shows the per-job message ("At most 2 ... in a job").
  - jobsLibraryStepPattern.test.ts:219-220 pins that wrong reason.
- **Settled labels:**
  - A "keeps working" label the red gate settles (AC76) cannot be changed afterwards.
  - If that scenario later fails as "keeps working", the send-back asks the proposer to relabel what it cannot change. This is as written in FR67, but the only end is stuck.
- **Naming:**
  - `MAX_MISLABEL_SEND_BACKS` also caps locked-check send-backs (jobs.ts:117, :248-250) and sits next to `MAX_SEND_BACKS` (FR72's sign-off rounds, :131).
  - "Send-back" now names three different mechanisms.
- **Pattern match (suspected):** M51zzs's pattern-form match turns any `{x}` into "match anything" (scenarios.ts:101). A request like `Then {x}` matches every Then step. Only the owner's approval guards this.
- **Stale test name and old ACs:**
  - The name jobsPlan.test.ts:176 still says "a second bad plan makes the job stuck" (now 3).
  - These old ACs are still ticked though their tests now assert something else (each traces to a recorded amendment):
    - M51t-AC3: re-asks used the same seed; they now use a different one.
    - M51v-AC3: three cut-off replies became two.
    - M51zk: an unused-step request was an invalid reply; now refused at no cost.
    - M39-AC2/AC3: 3 attempts became 4.
    - M40a-AC1: 2 plan attempts became 3.
    - M51h-AC1: the thinking-on path was removed.
  - The archive files carry no "superseded" note.

## B. Recurring failure types: root fix or symptom by symptom

| Type | Times seen | Fix milestones | Judgement |
|---|---|---|---|
| Locked checks no correct code can pass | ~9 | zd, zf, zj, zk-zm, zzd, zzq, zzr, zzs | Symptom by symptom; no general "can this be passed" check before locking |
| Plan or split dead ends (mostly job 04) | ~8 | l, zc, ze, zi, zz, zzn, zzo | Symptom by symptom; try 3's follow-ups still open |
| Job 06 proposal against the library step | 4 | zq, zzp | Caused by M51zj; patched twice |
| Mislabelled scenarios | 3 rounds | n, zza, zzm | Root fix for one sign only ("new" that already passes) |
| Step wording against Cucumber expressions | 3 | za, zw (try 5: none) | Symptom by symptom |
| Feedback trimmed too far | 3 | zf, zzo, zzr | Symptom by symptom (finding 9) |
| Server's own examples teach a mistake | 2 | k, zzr | Fixed when seen |
| Reviewer quality and runaway replies | several | t, v, x, y, z, zzj, zzk | Root fix (separate review model, cap and re-ask); not recurred |
| Driver and queue tooling | 2 | b, zzl (+ zg, zh, zp, zt) | Fixed |
| Records too thin to diagnose | 3 | g, m, zm | Root fix; not recurred |

## C. Complexity of jobs.ts

- **Size:** grew from 2046 lines at the M51 baseline (fb2bb72) to 3505 now (+71%). `JobService` is a single class of about 3000 lines.
- **Longest functions:**
  - `writeAndProveChecks` at about 387 lines (jobs.ts:1343-1729): one attempt loop with an inner request loop and an if/else chain nested about six levels deep.
  - `workTask` at about 219 lines.
  - `proposeScenarios` at about 184 lines.
- **Limits:** about 19 separate cap and limit constants.
- **Spread-out state handling:**
  - 21 setup-clock pause/resume calls.
  - Going stuck is done in about 16 places: `markStuck`, three local `stuck` helpers, `stuckWithView`, `setupLimitPassed`, and inline sets.
- **Copied code:** about 8 near-copies of the "call the model, check the reply, log it, retry with reasons" loop.
- It is still readable for its authors, mainly thanks to the FR-tagged comments. But the edge clashes in findings 3, 4, 5, 8 and 12 are exactly the kind of bug this structure produces: each new rung is added where its trigger is, without one place that owns job state changes.

## D. Recommendations (for the owner to decide; nothing was changed)

1. **Pause the fix-per-failure loop before try 9 and the model switch.**
   - Choose the bar knowingly. 6/6 has not been reached in 12 completed runs, at about 78% per job. With five possible jobs, the chance of a clean run is about 0.78^5 ≈ 29%.
   - Options:
     - "each job proven ready at least once across tries";
     - a rate bar such as ≥ 80% over N runs;
     - keep 6/6 but accept it is mainly a lottery on reruns.
2. **One general guard for the biggest failure type** instead of more narrow refusals. Before locking, prove the step definitions can pass with a working change, for example:
   - a cheap "reference implementation" pass, where the step-definition writer or the planner also writes a throw-away correct change and the server checks the new scenarios pass with it;
   - or a fixed lint of known traps: state kept between scenarios, catch-all handlers, and a parameter-count mismatch for both kits.
3. **Fix the edge clashes found here before the next live try**:
   - findings 3 (start-over against an allowed replacement), 4 (one shared failing-scenario parser), 5 (start-over during an owner send-back round) and 8 (the FR84 counting reading).
   - Each is small. 3 and 5 need a sentence in FR67.
4. **Bring the written rules up to date:**
   - amend AC62, or add a general clause, to list every owner-approved test edit;
   - add an explicit FR84 amendment for M51zzs's counting;
   - mark superseded AC ids in the archive.
5. **Fix the trim at its root:** keep the whole failure output up to the size cap, trimming only by size and noise, instead of whitelisting known line shapes.
6. **Treat the job-model switch as a reset.** Re-baseline with a fixed number of six-job runs before judging any further fix, so wording fixes tuned to the old model are not mistaken for regressions or progress.
7. **Consolidation, when there is a quiet moment:**
   - one call-check-retry helper;
   - one job-ending function that also stops the setup clock;
   - one send-back record and cap type covering both kinds;
   - one failing-scenario parser;
   - step-definition checks as an ordered list of check functions;
   - a real `kind` field on library-step requests instead of `where === ""`.
8. **Stop saying "model variance" without evidence.** Require a repeat count or a replay before a failure is classed as variance; four such calls turned out to be real defects.
