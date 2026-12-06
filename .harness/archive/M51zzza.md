## M51zzza — On the Jobs screen a row of project choices, starting on "All", shows only the chosen project's jobs

Status: DONE

### Outcome

FR90 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner quote: "if you just got to the job screen you should be able to filter by project because atm it's just loads of jobs for all different projects". On mobile/src/app/jobs.tsx a row of choices sits above the job list: "All", then one per project in FR63's list as the Mac reports it. Choosing one shows only that project's jobs, applied on the phone to what each poll returns; opening Jobs from the ☰ menu always starts on "All" and the choice is not stored on the phone; a chosen project with no jobs shows a no-jobs sentence instead of an empty list; a job whose project is not in the Mac's list appears only under "All"; choosing a ready project preselects it in the New job form, still changeable. Filter logic lives beside the existing screen logic (mobile/src/ui/jobsScreen.ts pattern) with its own tests. Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests only; the batch ends with the full mobile suite in M51zzzc (AC88). Phone only (C1): no server file changes, no live action, no restart. First of three milestones from that decision; signals: none (one subsystem C1, about 3-4 files, 1-2 worker tasks, one outcome); FR89 and FR91 are separate milestones because they are independently demonstrable outcomes (MULTIPLE_OUTCOMES avoided by the seam).

Owns: FR90. Traces to: FR90, AC86, AC50.

### Architecture

C1

### As-Built
- .harness/as-built/M51zzza.md — RECORDED: 4 of 10 files attributed, C1 observed, 1 edge; claim mismatches 2 (C1 Location lists mobile/app/ but route is mobile/src/app/jobs.tsx; C1 Realises omits FR90); untracked reports/ and research_notes/ files unmapped

### Acceptance Criteria

- [x] **M51zzza-AC1**: Mobile tests show the Jobs screen's filter choices are "All" followed by one choice per project in the Mac's project list, and that Jobs opened from the ☰ menu starts on "All" (the choice is not stored on the phone).
- [x] **M51zzza-AC2**: Mobile tests show that choosing a project shows only that project's jobs, and that a later poll's result is shown filtered to the same project.
- [x] **M51zzza-AC3**: Mobile tests show that a chosen project with no jobs shows a plain no-jobs sentence instead of an empty list, and that a job whose project is not in the Mac's project list appears only under "All".
- [x] **M51zzza-AC4**: Mobile tests show that choosing a ready project preselects it in the New job form and the owner can still change that choice, while choosing a project that is not ready preselects nothing.
- [x] **M51zzza-AC5**: The focused mobile tests for the Jobs screen pass (new and existing, any existing-test edit only with the owner's OK), `cd mobile && bun run typecheck` exits 0, and the diff from Baseline changes no server file.

### Baseline

ce8183c66ee8da1482886efb48bca9c48c7dc5a2 on m51zzza-jobs-project-filter (tree clean apart from three untracked owner research files under reports/ and research_notes/, left untouched and uncommitted)

### Evidence

- M51zzza-AC1: mobile/src/ui/jobsProjectFilter.test.ts 'M51zzza-AC1' tests (All first then one choice per project in the Mac's order incl. a not-ready project; empty list -> only All; a project named All gets its own choice; ALL_PROJECTS is null) and mobile/src/app-routing/jobsProjectFilter.structure.test.ts 'M51zzza-AC1: shows a row of filter choices that starts on All and is not stored or reset on focus' (useState<ProjectFilter>(ALL_PROJECTS); no setFilter in the focus effect; no AsyncStorage/setItem). Verifiers: T1 16/0 + typecheck 0 (.harness/evidence/M51zzza-T1-verifier.log); T2 166/0 + typecheck 0 (.harness/evidence/M51zzza-T2-verifier.log). Commits 21aa987, 66025dc.
- M51zzza-AC2: jobsProjectFilter.test.ts 'M51zzza-AC2' tests (only the chosen project's jobs; the same filter applied to a later poll's different jobs array returns only that project's jobs; null returns all; input not mutated) and structure test 'M51zzza-AC2: rows are filtered at render from the unfiltered polled jobs' (rows = toJobRows(filterJobsByProject(jobs, filter, projects)) outside the focus effect; onUpdate still setJobs(r.value.jobs)). Verifier logs as AC1. Commits 21aa987, 66025dc.
- M51zzza-AC3: jobsProjectFilter.test.ts 'M51zzza-AC3' tests (noJobsForProjectMessage gives 'No jobs for <name> yet.' for a chosen project with 0 jobs, null for All and for count > 0; a job whose project is not in the list shows under All only, hidden under every project filter including its own unlisted name) and structure test 'M51zzza-AC3: an empty chosen project says so in words' (noJobsForProjectMessage call, ListEmptyComponent testID jobs-filter-empty). Verifier logs as AC1. Commits 21aa987, 66025dc.
- M51zzza-AC4: jobsProjectFilter.test.ts 'M51zzza-AC4' tests (newJobProjectAfterFilter: ready -> its name; not ready -> null; not listed -> null; All -> current unchanged; later owner pick kept) and structure test 'M51zzza-AC4: choosing a filter preselects the New job project, which the chips can still change' (filter press calls newJobProjectAfterFilter; New job chips still setProject(name); readyProjectChoices(projects) kept). Verifier logs as AC1. Commits 21aa987, 66025dc.
- M51zzza-AC5: T2 verifier ran the focused Jobs-screen tests (new jobsProjectFilter.test.ts, jobsProjectFilter.structure.test.ts; existing jobsScreens.structure.test.ts, keyboardHandling.test.ts, screenLook.test.ts, jobsScreen.test.ts) 166 pass 0 fail, then bun run typecheck exit 0 (.harness/evidence/M51zzza-T2-verifier.log); no tracked test file changed (git diff --stat over test files empty), no server file changed (verifier git diff/status). No existing-test edit, so no owner OK needed. Reviewer re-runs the Validation command.
- Tasks:
  T1 — pure filter logic (jobsProjectFilter.ts)   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS; commit 21aa987
  T2 — wire filter into jobs.tsx                  Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS; commit 66025dc

### Validation

- `cd mobile && bun test src/ui/jobsProjectFilter.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/screenLook.test.ts src/ui/jobsScreen.test.ts && bun run typecheck; and from the repo root: git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- server shared (expect empty)`

### Review
- Cycle 1: PASS (Mid tier, sonnet reviewer; diff ce8183c..77b134a; per-criterion AC1-AC5 PASS; findings 0/0/0; validation re-run: 6 focused mobile files 166 pass/0 fail, mobile typecheck 0, no server/shared diff; log .harness/evidence/M51zzza-review.log).

### Review Cycles

0

### Follow-ups

- Size 5 criteria, shape and signals unchanged at pick-up (no signal). Archiving checked at phase open: milestones.md 2126 lines, but every settled milestone except the protected M51zzz is already a stub; nothing archivable.
- Not checked on a device: whether opening Jobs from the menu while a Jobs screen is already in the stack mounts a fresh screen (router.push in HeaderMenuView.tsx) and so starts on All. The filter is plain component state, never stored and never reset on focus. Live proof belongs to M52 (AC50).
- Structure tests check source text only: filter chip highlight and styling, and the rendered no-jobs sentence, rest on the verifier's diff read, as is usual for .tsx screens here.
- Planning note: Planned 2026-10-25 (after requirements commit 8a3978b). Size/shape: 5 criteria (run it); shape OK (the mobile app's own test suite over its screens, as M51zu/M51zv; live proof on the iPhone is M52/AC50). Operational signals: none.
- Ordering: inserted after M51zzz and before M52 by the owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b: M51zzza (FR90: Jobs project filter, AC86 filter half) -> M51zzzb (FR89: tap a project on Projects to open its jobs, AC86 tap half) -> M51zzzc (FR91: name warning waits, AC87; AC88 end-of-batch mobile typecheck and full suite) -> M52 (AC50 amended: phone session redone from step 0, reusing m52-ts). Filter first because the tap destination is the filtered Jobs screen, so FR89 builds on FR90's filter.
