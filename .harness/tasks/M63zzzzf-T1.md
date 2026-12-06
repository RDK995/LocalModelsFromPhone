TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one shared record-pick helper in e2e-checkpoint.ts used by previewResume and prepareResume, plus a new temp-home test file; ordinary implementation with a clear test oracle".

Goal:
Resuming a saved run (previewResume and prepareResume in server/scripts/e2e-checkpoint.ts) reads only that run's own feature and jobs, so another project's leftover feature/job records in the test home (or a snapshot) are ignored instead of making the run "fresh" with `the saved state holds 2 features, not one`.

Relevant Requirements:
- FR202 (1)-(4): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3799-3821. AC201: lines 5512-5517. Read both.
- Milestone M63zzzzf, .harness/milestones.md section "## M63zzzzf" (Outcome paragraph has the planned fix in detail).

Background (why it fails today):
- previewResume (~line 486 onward) reads `featuresDir`/`jobsDir` (the live test home's features/jobs folders when the live run is this run, else the snapshot's) and counts every *.json: `if (featureFiles.length !== 1) return no(\`the saved state holds ${featureFiles.length} features, not one\`)`. The real test home also holds a stopped feature of another project (project `m63zi-check-...`), so count is 2 and every resume is refused.
- prepareResume (~line 357 onward) does the same on the snapshot: `the checkpoint holds ${featureFiles.length} features, not one`, and copies every feature/job file of the snapshot.
- Feature and job records carry a string `project` field (see filesOfProject in server/scripts/test-server.ts ~294, which moveAside uses). liveRunId (~96) already filters by project. evidenceFeatureId (~45) reads `<evidenceRoot>/<runId>/feature.json` id. resolveCheckpoint returns `runJson` (with `feature_ids`) when it matched by run.json.

What to build:
(1) One shared helper in e2e-checkpoint.ts (not exported unless the tests need it; name your choice, e.g. `pickRunRecords`) that, given a features folder, a jobs folder, the project, and an optional target feature id, returns the run's feature file + record and the run's job files/records, or a reason.
  - Target feature id, in order: the run's evidence feature.json id (evidenceFeatureId(evidenceRoot, runId)); else the checkpoint's run.json `feature_ids` when it names exactly one (only available when resolveCheckpoint returned runJson; in prepareResume after moveAside, the snapshot matched by run.json); else none.
  - A record is IGNORED (not counted, not read as the stuck job, not copied) only when its file parses to an object whose `project` is a string different from the run's project, or (features only) when a target id is known and the record's `id` is a string different from it. Every other file (including unparseable ones or ones without an id) is kept and handled exactly as today, so existing reasons such as `the feature record is not readable` and `job record X is not readable` keep their text and their trigger.
  - Exactly one remaining feature: that is the run's feature. Zero, or two or more: fresh with the count line naming the project — previewResume `the saved state holds N features of project <project>, not one`; prepareResume `the checkpoint holds N features of project <project>, not one` (each still wrapped by the existing `run <id> cannot be resumed (...)` / `Run <id> cannot be resumed (...), so a fresh run is done.` wrappers).
  - previewResume (both the live branch and the snapshot branch) and prepareResume both use this helper.
(2) prepareResume touches only the run's project: the `copies` list holds only the picked feature file and the kept job files (and the kept jobs' worktrees, step library and project folder as today); the final feature write (today `join(paths.features, featureFiles[0])`) goes to the picked feature's file name. Every other project's feature, job, worktree, step-library and projects.json records must stay byte for byte as they were.
(3) Unchanged: resolveCheckpoint, liveRunId, run.json writing, planRewind and RESUME_JOB_FIELDS, exported function signatures and result types, the driver (e2e-driver*.ts) and runner, and every other fresh-run reason and its text.

New test file: server/scripts/e2e-checkpoint-other-project.test.ts (bun:test). Reuse the fixture style/helpers of server/scripts/e2e-checkpoint.test.ts (temp test home, evidence root, project git repo, job worktree) — copy helpers into the new file rather than editing the existing test file. Tests (red first: they must fail on the current code, then pass):
  a. Live run in a temp test home that also holds another project's stopped feature and a job of that project: previewResume returns resumable true, checkpointFound true, at the stuck task (assert point / stuckStage as the existing tests do), and its reason does not contain `holds 2 features`.
  b. prepareResume on that same home (test server stopped, i.e. no live server.pid) returns status "ready" with the rewind point; the other project's feature file, job file, its worktree folder contents (if you give it one), and its projects.json entry are byte-identical before and after (compare file bytes / a hash of the folder tree; for projects.json compare the other project's entry JSON).
  c. The same run resumes from a moved-aside snapshot as well (run not live; snapshot under <home>/moved-aside/ found by resolveCheckpoint) with the other project's records present in the live folders: previewResume resumable and prepareResume ready, other project's records byte-identical.
  d. Two features of the run's own project, no evidence feature id and no run.json naming them: previewResume (and prepareResume, if reachable) gives the fresh/not-resumable result with a reason containing `features of project <project>, not one` (exactly one line).

Relevant Files:
- server/scripts/e2e-checkpoint.ts (the change)
- server/scripts/e2e-checkpoint.test.ts (fixture helpers to copy; do not edit)
- server/scripts/test-server.ts (moveAside, filesOfProject, testServerPaths; read only)
- server/scripts/e2e-driver.ts (~501, caller of previewResume; read only)

Files Allowed To Change:
- server/scripts/e2e-checkpoint.ts
- server/scripts/e2e-checkpoint-other-project.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests: no existing test file may change at all.
- Red -> Green -> Refactor: write the new tests, run them and see them fail on the current code (record that output), then implement.
- Tests use only temp folders (mkdtemp under os.tmpdir()); never touch ~/.phone-models-test, ~/.phone-models or any real home. Never start, stop or restart any server; never use launchctl; never contact 127.0.0.1:7789 (and do not need 7799).
- No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean) in /Users/ryankenny/Projects/CodingHarnessv2. git inside temp fixture repos is fine. Other people's uncommitted files under .harness/evidence/ are not yours; leave them alone.
- Run every test command in the foreground, once, with no sleep/poll loops. Never copy tokens anywhere.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-checkpoint-other-project.test.ts scripts/e2e-checkpoint.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/test-server-move-aside.test.ts scripts/test-server-run-id.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the red run's failing output, briefly)
- Test result (pass/fail counts per command)
- Unresolved issues
