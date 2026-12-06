## M63zzzzf — Resuming a saved run reads only that run's own feature and jobs, so another project's leftover records in the test home no longer make every run start from scratch

Status: DONE

### Outcome

FR202 (AC201). Owner's answer 2026-11-11 in chat; built first, before M63zzzzg and before the fix loop carries on. Agreement: owner's answer 2026-11-11, word for word (recorded in requirements.md Decisions / Clarifications 2026-11-11 "Resume reads only the run's own feature; jest added to the bun:test names"): Q2 "I also found why none of the 4 runs picked up from a saved run: every one started from scratch. There's an old leftover from a test on 6 November in the test server's folder. The resume step counts it as a second feature and gives up to be safe. Fix: make the resume step only look at this test's own feature. Should I fix it before the loop carries on?" Answer "Fix it first (Recommended)"; plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR198 (2), (3), (5) (M63zzzz). What failed: none of the fix loop's 4 runs of the batch started 2026-11-10 21:57Z (3lrcym, xpsbb1, ipthuz, 66jqk4; fixes M63zzzzc, M63zzzzd, M63zzzze) resumed from a checkpoint; each run's fix-plan.json has resume_ok false, reason `run <id> cannot be resumed (the saved state holds 2 features, not one)`. Cause (found at planning, 2026-11-11): the run being resumed was still live, so previewResume (server/scripts/e2e-checkpoint.ts ~502-528; called by the driver, server/scripts/e2e-driver.ts:501) read paths.features = ~/.phone-models-test/features and counted every *.json (~526-528); that folder also holds 740a3785-06a1-47d4-bb3f-3a164b876848.json, project m63zi-check-1793958789595, state stopped, created 2026-11-06T09:53:09Z, next to the run's own c9f2b81e (project e2e-front-end-screen). prepareResume (~382-384, `the checkpoint holds N features, not one`) counts the same way in the snapshot; snapshots under moved-aside/ are written by moveAside (server/scripts/test-server.ts ~310, filesOfProject) with the project's records only, so they hold one feature each today. liveRunId (~96) already filters by project. Fix (FR202 (1)-(2)): (1) one shared helper in e2e-checkpoint.ts picks the run's feature and jobs in a features/jobs folder pair: the target feature id is the run's evidence feature.json id (evidenceFeatureId), else the checkpoint's run.json feature_ids when it names exactly one, else none; feature records whose project is not the run's project, or whose id is not the target id when one is known, are ignored, and job records whose project is not the run's project are ignored (not counted, not read as the stuck job, not copied); exactly one remaining feature is the run's feature; none, or two or more of this project that the target id cannot tell apart, give fresh with a line naming the project (`the saved state holds N features of project <project>, not one`; prepareResume `the checkpoint holds N features of project <project>, not one`); previewResume (live and snapshot branches) and prepareResume both use it; (2) prepareResume's move-aside and restore touch only the run's project: every other project's feature, job, worktree, step-library and projects.json records stay byte for byte as they were (the copies list holds only the picked feature and jobs; the final feature write goes to the picked feature's file). Unchanged: resolveCheckpoint, liveRunId, run.json, planRewind and RESUME_JOB_FIELDS, the driver's resume_ok rules and replay gate, the runner's --resume-from, every other fresh-run reason and its text. Needs owner OK: none expected (no existing test asserts the old count text; checked at planning with grep `features, not one` over scripts/ and src/); any existing expect line that changes is a stop for the owner. Planned tasks: T0 archive M63zzzzd detail to .harness/archive/ (Cheap); T1 the shared feature/jobs pick in e2e-checkpoint.ts used by previewResume and prepareResume, with a new temp-home test file e.g. scripts/e2e-checkpoint-other-project.test.ts (live run plus another project's stopped feature and job: preview resumable at the stuck task, prepareResume ready and the other project's files byte-identical before and after; the same from a moved-aside snapshot; two features of the run's own project with no evidence feature id give fresh naming the project) (Mid); T2 the AC4 checks (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded (at most about 8 files per run): group 1 `bun test scripts/e2e-checkpoint.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/test-server-move-aside.test.ts scripts/test-server-run-id.test.ts` plus the new test file; then `bun run typecheck`; no full suite. No live run is needed: the fix loop's next run is the proof. The owner's real server (127.0.0.1:7789) is read-only as today, and neither the fix-loop driver nor the test server is started, stopped or restarted by this milestone.

Owns: FR202. Traces to: FR202, AC201, FR198, AC197, FR137, FR150. Depends on: M63zzzze.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzf.md — RECORDED; components NEW-e2e-checkpoint; 2 of 15 files attributed, 1 edge; claim mismatches 2 (C16 claimed but no server/src/jobs/ file changed; NEW-e2e-checkpoint observed but not claimed).

### Acceptance Criteria

- [x] **M63zzzzf-AC1**: With the run live in a temp test home that also holds another project's stopped feature and job (the shape of ~/.phone-models-test on 2026-11-11), previewResume says the run is resumable at its stuck task, and the reason no longer says the saved state holds 2 features (AC201 (a), FR202 (1)).
- [x] **M63zzzzf-AC2**: prepareResume on that home restores and rewinds the run (status ready), and the other project's feature, job, worktree and projects.json records are byte-identical before and after; the same run resumes from a moved-aside snapshot as well (AC201 (b), (c), FR202 (1), (2)).
- [x] **M63zzzzf-AC3**: Two features of the run's own project that the run's feature id cannot tell apart (no evidence feature id, no run.json) still give fresh, with one plain line naming the project; every other fresh-run reason and its text is unchanged (AC201 (d), FR202 (1), (3)).
- [x] **M63zzzzf-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; the focused group (scripts/e2e-checkpoint, e2e-runner-resume, e2e-driver-resume, e2e-driver-resume-loop, test-server-move-aside, test-server-run-id and the new test file) and server typecheck pass with counts recorded (AC201 (e), FR202 (4)).

### Baseline

3418ab13a2929136ec601436e0c126b56c725b04 on m63zzzzf-resume-own-feature

### Evidence

- Baseline 3418ab13 on m63zzzzf-resume-own-feature (tree had only others' .harness/evidence/e2e changes and pre-existing untracked files; nothing committed for them).
- T0 (Cheap haiku attempt 1, BOUNDED_LOW_RISK) PASS, 19e39049: M63zzzzd archived to .harness/archive/M63zzzzd.md (59 lines, stub 12, byte-identical); .harness/evidence/M63zzzzf-T0-verifier.log.
- T1 (Mid sonnet attempt 3, ORDINARY_IMPLEMENTATION) PASS, 0c447523: server/scripts/e2e-checkpoint.ts pickRunRecords (ignores only records parsed with another string project, or features with another id when the target id is known; unreadable files kept, so existing reasons unchanged) and targetFeatureIdOf (evidence feature.json id, else run.json feature_ids when exactly one); previewResume (live and snapshot) and prepareResume use them; count lines now `holds N features of project <project>, not one`; prepareResume copies and writes only the picked feature file and kept jobs. New server/scripts/e2e-checkpoint-other-project.test.ts tests a-d; red on 3418ab13 (a, d fail; b, c pass), green 88/0 over the 7-file group; .harness/evidence/M63zzzzf-T1-verifier.log. AC1 (test a), AC2 (tests b, c), AC3 (test d; other fresh-run texts compared unchanged).
- T2 (Cheap haiku attempt 1, BOUNDED_LOW_RISK) PASS: .harness/evidence/M63zzzzf-T2-ac4.log, .harness/evidence/M63zzzzf-T2-verifier.log: no existing *.test.ts modified/deleted since 3418ab13, 0 removed expect lines; focused group 88 pass 0 fail 417 expect exit 0; typecheck exit 0; planReplay 5/0; redReplay 11/0. AC4.

### Validation

From server/, each in the foreground:
- `bun test scripts/e2e-checkpoint-other-project.test.ts scripts/e2e-checkpoint.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/test-server-move-aside.test.ts scripts/test-server-run-id.test.ts`
- `bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts`
- `bun run typecheck`

### Review

Cycle 1 (2026-11-11): PASS — M63zzzzf-AC1..AC4 all PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Tier Mid, reviewer model sonnet (T1 Mid-routed; no Opus task in diff). Scope whole milestone, diff 3418ab13..0b8c69cc. Reviewer re-ran focused 7-file group 88/0, planReplay 5/0, redReplay 11/0, typecheck 0; full suite not run, per the run rules. Log .harness/evidence/M63zzzzf-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from the owner's answer in chat (Q2, answer "Fix it first (Recommended)"), after the fix loop batch stopped at round 3 plan-fix (run 2026-11-11T03-20-52-773Z-66jqk4, kind fix-needs-test-change); plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome. Built before M63zzzzg.
- Interpretation (recorded): the run's feature is picked by its evidence feature.json id first, then run.json feature_ids, then the project name; other projects' job records are ignored as well as their features; the stale 740a3785 feature in ~/.phone-models-test is left where it is (the owner's real data rules: nothing deleted).
- Review note (T1 verifier): tests b and c pass on the baseline code too, because moveAside already writes only the project's records into the snapshot; tests a and d are the ones that fail on the old code. Test d checks the reason with toContain, not that it is exactly one line (the reason is built from a single-line template).

