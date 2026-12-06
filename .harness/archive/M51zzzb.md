## M51zzzb — Tapping a project on the Projects screen opens the Jobs screen showing only that project's jobs

Status: DONE

### Outcome

FR89 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner quote: "ATM when you create a project you can't click on it. You should be able to click on a project and see the jobs under it on the job screen". On mobile/src/app/projects.tsx every project row is tappable; tapping one opens the Jobs screen with M51zzza's filter set to that project (passed as a route parameter, not stored); if the project is ready it is also preselected in the New job form (only ready projects take a job, FR65), otherwise nothing is preselected. Opening Jobs from the ☰ menu afterwards still starts on "All". Needs M51zzza DONE. Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests only; the batch ends with the full mobile suite in M51zzzc (AC88). Phone only (C1): no server file changes, no live action, no restart. Second of three milestones from that decision; signals: none (C1, about 2-4 files, 1-2 worker tasks, one outcome).

Owns: FR89. Traces to: FR89, AC86, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zzzb.md — RECORDED: 5 of 8 files attributed, C1 observed, 0 cross-component edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzzb-AC1**: Mobile tests show every project row on the Projects screen is tappable and that tapping a row opens the Jobs screen with that project passed to it.
- [x] **M51zzzb-AC2**: Mobile tests show the Jobs screen opened from a project tap starts filtered to that project, with that project preselected in the New job form when it is ready and nothing preselected when it is not.
- [x] **M51zzzb-AC3**: Mobile tests show that opening Jobs from the ☰ menu after a project tap still starts on "All".
- [x] **M51zzzb-AC4**: The focused mobile tests for the Projects and Jobs screens pass (new and existing, any existing-test edit only with the owner's OK), `cd mobile && bun run typecheck` exits 0, and the diff from Baseline changes no server file.

### Baseline

f0e8405812a12e1a985f3d00c1539bfc5573f1ae on m51zzzb-project-tap-opens-jobs (tree clean apart from three untracked owner research files under reports/ and research_notes/, left untouched and uncommitted)

### Evidence

- M51zzzb-AC1: projectToJobs.structure.test.ts 'M51zzzb-AC1: every row is a TouchableOpacity that pushes the Jobs route for its project, with no status condition'; projectJobsRoute.test.ts 'M51zzzb-AC1: project tap route' (commit e99d2b7)
- M51zzzb-AC2: projectJobsRoute.test.ts 'M51zzzb-AC2: Jobs reads the parameter' (4 tests); projectToJobs.structure.test.ts 'M51zzzb-AC2: reads the parameter, sets the filter outside the focus effect, preselects once per value' (commit e99d2b7)
- M51zzzb-AC3: projectJobsRoute.test.ts 'M51zzzb-AC3: the menu route has no parameter'; projectToJobs.structure.test.ts 'M51zzzb-AC3: the filter still starts on All, nothing is stored, and the menu route has no parameter' (commit e99d2b7)
- M51zzzb-AC4: verifier run: 189 pass / 0 fail across 9 focused files, tsc --noEmit exit 0; git diff 61fd91e -- '*.test.ts' empty; no server/ or shared/ change (commit e99d2b7)
- Tasks: T1 project tap to filtered Jobs — Mid (ORDINARY_IMPLEMENTATION: RN wiring across two screens plus pure helper, oracle partly structural), attempt 3, PASS; verifier .harness/evidence/M51zzzb-T1-verifier.log; commit e99d2b7

### Validation

- `cd mobile && bun test src/ui/projectJobsRoute.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/projectsScreen.test.ts src/ui/jobsProjectFilter.test.ts src/ui/jobsScreen.test.ts && bun run typecheck; and from the repo root: git diff --stat f0e8405812a12e1a985f3d00c1539bfc5573f1ae HEAD -- server shared (expect empty)`

### Review
- Cycle 1: PASS (Mid tier, sonnet reviewer; diff f0e8405..1f71327; per-criterion AC1-AC4 PASS; findings 0/0/0; validation re-run: 9 focused mobile files 189 pass/0 fail, mobile typecheck 0, no server/shared diff, no pre-existing test edited; log .harness/evidence/M51zzzb-review.log).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-25 (after requirements commit 8a3978b). Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over its screens, as M51zu/M51zv; live proof on the iPhone is M52/AC50). Operational signals: none.
- Ordering: inserted after M51zzz and before M52 by the owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b: M51zzza (FR90: Jobs project filter, AC86 filter half) -> M51zzzb (FR89: tap a project on Projects to open its jobs, AC86 tap half) -> M51zzzc (FR91: name warning waits, AC87; AC88 end-of-batch mobile typecheck and full suite) -> M52 (AC50 amended: phone session redone from step 0, reusing m52-ts). Filter first because the tap destination is the filtered Jobs screen, so FR89 builds on FR90's filter.
- Not unit-testable here: whether a Jobs screen already open in the navigation stack picks up a new project parameter (effect keyed on the parameter, so it should); confirm in the M52 phone session (AC50 amended covers tapping m52-ts).
