## M51zzu — A locked-check send-back keeps an owner-allowed library-step replacement, and during a sign-off fix round starts over from that round

Status: DONE

### Outcome

FR67 amended, AC80 (a) and (c) (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit findings 3 and 5). Two edge clashes of FR67's locked-check send-back (M51zzq): it did not know about an allowed FR84 library-step replacement, and it reset to the job's starting commit even inside an FR72 fix round, throwing away work the owner had already reviewed. Now: when the locked-check send-back starts the step definitions over, any library-step replacement the owner allowed earlier in the job is re-applied in the reset branch, is not listed among the files to rewrite, is not refused as a frozen library file and does not count again toward FR84's 2 requests; and when it fires during an FR72 fix round (or after an FR71 stuck send-back with a note) the branch is reset to the commit at which that round began, keeping the reviewed work, and planning then plans the owner's asked-for changes. Proved offline through the server API with a scripted fake Ollama. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR67 ownership moves here from M51zzq (DONE before this amendment). AC80 was split on MULTIPLE_OUTCOMES and CONCURRENCY_LIFECYCLE (two signals): (a)+(c) change the locked-check send-back's reset and restart (lifecycle), (b)+(d) are the parser and request counting (M51zzv). Signals counted for this part: CONCURRENCY_LIFECYCLE (the branch reset point and the re-applied replacement change job lifecycle ownership); seam check: (a) and (c) are both properties of the one send-back restart path and share its tests, so not split further. Routing hint: lifecycle work, likely Top on its own merits.

Owns: FR67. Traces to: FR67, FR84, FR72, AC80.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzu.md — RECORDED: 6/12 files attributed; C16 (context C4, C6, C7); claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzu-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac (AC80 (a)): in a job where the owner allowed an FR84 library-step replacement, a later locked-check send-back re-applies that replacement in the reset branch, does not list it among the files to rewrite, does not refuse writing it as a frozen library file, and does not count it again toward FR84's 2 requests per job.
- [x] **M51zzu-AC2**: Through the server API with a scripted fake Ollama (AC80 (c)): a locked-check send-back that fires while the job is in an FR72 fix round (the owner sent it back with a note) resets the job branch to the commit at which that round began, not to the job's starting commit, so the commits the owner already reviewed stay on the branch; planning then plans the owner's asked-for changes as before. The same holds after an FR71 *stuck* send-back with a note.
- [x] **M51zzu-AC3**: A locked-check send-back outside any fix round, with no allowed replacement, still behaves as M51zzq proved (reset to the job's starting commit, fresh planning and ladders); the existing locked-check send-back tests pass, any edit to them made only under the 2026-10-24 standing OK and listed by commit.

### Baseline

8cdfeaaefe55232168e2d4c7e94a70460e7e90ad on m51zzu-send-back-keeps-replacement-and-round

### Evidence

- T1 — AC80 (a) allowed library-step replacement kept on a locked-check send-back: Mid attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION) — commit 54c4064; verifier .harness/evidence/M51zzu-T1-verifier.log: new server/src/http/jobsLockedCheckLibraryStep.test.ts (live send-back + stop/resume mid-rewrite) red on pre-task code (library file listed to rewrite), green after; packet Tests minus Replay02 23/0, typecheck 0; regression group 34/0; no existing test edited. Packet Tests exit 1 only on jobsLockedCheckReplay02.test.ts M51zzq-AC5, shown pre-existing: fails at 8cdfeaa (FR88 trap (4) catches the recorded try 7 job 02 step definitions at attempt 1), passes at 712a7a7 — a regression M51zzt's focused groups did not run; handled as T1b under the standing OK.
- T1b — M51zzq-AC5 replay test brought in line with FR88 (standing-OK existing-test edit, AC3): Cheap attempt 1, PASS (routed Cheap: BOUNDED_LOW_RISK) — commit 8e39a0c; verifier .harness/evidence/M51zzu-T1b-verifier.log: bun test jobsLockedCheckReplay02.test.ts 2/0 + typecheck 0; edit confined to that file, removed assertions are exactly the send-back ones FR88 replaces; listed in requirements Decisions "Owner-approved edits to existing tests".
- T2 — AC80 (c) a send-back during a sign-off fix round or after a stuck send-back with a note keeps the reviewed commits (AC2, AC3 regression): Top attempt 4, PASS (routed Top: CROSS_CUTTING) — commit ea5cf67; verifier .harness/evidence/M51zzu-T2-verifier.log: new server/src/http/jobsLockedCheckFixRound.test.ts (sign-off round, stuck round, stop/resume mid-rewrite in a round; reviewed commits kept, round base recorded, owner note in planning) red on pre-task sources (3 fail), green after; packet Tests 29/0 + typecheck 0; regression 41/0 (jobsSendBack, jobsSignOff, jobsSignOffApprove, jobsStuckExits, jobsStuckReason, jobsLadder, jobsLibraryStepReplacement); no existing test edited.

### Validation

- Focused (reviewer to run once, from server/, foreground): `bun test src/http/jobsLockedCheckFixRound.test.ts src/http/jobsLockedCheckLibraryStep.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck`, then `bun test src/http/jobsSendBack.test.ts src/http/jobsSignOff.test.ts src/http/jobsSignOffApprove.test.ts src/http/jobsStuckExits.test.ts src/http/jobsStuckReason.test.ts src/http/jobsLadder.test.ts src/http/jobsLibraryStepReplacement.test.ts`. Never the full server suite (batch suite is M51zzy). Last task-level runs: 29/0 + typecheck 0, 41/0 (T2 verifier).

### Review

Cycle 1: PASS (tier Top, model opus, reason HIGHEST_IMPLEMENTATION_TIER_TOP; diff 8cdfeaa..6d44709; AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (recorded in Follow-ups); reviewer re-ran locked-check group 29/0 + typecheck 0 and regression group 41/0, log .harness/evidence/M51zzu-review.log)

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, after requirements commit 8b92db0). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with a scripted fake Ollama). Operational signals: CONCURRENCY_LIFECYCLE (one; seam check done, see Outcome).
- Ordering: inserted after M51zzs and before M52 by the owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md: M51zzt (AC79 known traps, FR88) -> M51zzu (AC80 a+c) -> M51zzv (AC80 b+d) -> M51zzw (AC81 fuller failure output) -> M51zzx (AC82 driver sends back flagged proposals) -> M51zzy (AC83 record + AC84 end-of-batch full suite) -> M51zzz (AC85 six-job run, 4 of 5, its own owner OK) -> M52. M51zzi (AC72) is DEFERRED: AC85 replaces AC72 as the M52 gate; tries 1-8 stay recorded as run.
- Found while running M51zzu: M51zzt's focused groups did not include jobsLockedCheckReplay02.test.ts, which M51zzt's FR88 trap (4) broke (fails at 8cdfeaa, passes at 712a7a7); fixed here as T1b. The end-of-batch full suite (M51zzy) is where such misses are caught.
- T1 worker note: the rewrite prompt does not tell the writer that an allowed replacement was re-applied (the pattern file shows the replaced code) — outside AC1; reviewer to judge.
- T2 design reading (reviewer to judge against FR67): FR67 says the rewrite's red gate runs against the job's starting commit, but at a round's start the reviewed code already passes the new scenarios. T2 therefore still rewrites and red-gates at the job's starting commit, then resets the branch to the round's starting commit (send_back decision `base_commit` / send-back record `round_base`) and commits the proven step files there as "checks frozen". While the rewrite runs the reviewed commits are off the branch (reachable via `round_base` and reflog).
- T2 additions beyond the packet: protected tests from the reviewed commits stay protected while unchanged; a rewrite that ends stuck inside a round puts the branch back at the round's start (`keepRoundIfStuck`, event `fix_round_restored`) — no test covers this path. Not covered by tests: a non-empty `discarded_commits` after a round base. Old send-back records without `base_commit` fall back to the job's starting commit.
- Review cycle 1 OPTIONAL: no test covers keepRoundIfStuck (a rewrite inside a fix round that ends stuck should restore HEAD to round_base, event fix_round_restored); suggested case in jobsLockedCheckFixRound.test.ts where the rewrite fails all 4 attempts during a round.
