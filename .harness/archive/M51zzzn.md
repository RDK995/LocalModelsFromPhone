## M51zzzn — New job asks for the job in the project chosen in the Jobs filter and is hidden with words on "All" or a not-ready project, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR99 and AC99 end of batch (owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043). Owner quote: "We don't need the jobs on the bottom and the top, just top is fine." The New job form on the Jobs screen (mobile/src/app/jobs.tsx, mobile/src/ui/jobsScreen.ts, mobile/src/ui/jobsProjectFilter.ts) loses its own row of projects (FR89/FR90 preselection, M51zzzb/M51zzzd): a new job is asked for in the project chosen in FR90's filter row. With "All" chosen the form is hidden and the screen says "Pick a project to start a job" in its place; with a chosen project not ready for jobs (FR65) the form is hidden and the screen says in words that the project is not ready yet. Tapping a project on Projects (FR89) still opens Jobs with that project chosen, so New job is ready at once when the project is ready. Then the end-of-batch check for AC97-AC98 (AC99): mobile typecheck and the full mobile suite pass with counts recorded, no server file changes, and every existing test edited in the batch asserted only the old layout and is listed by commit in requirements Decisions. Existing tests: the owner OK of 2026-10-26 (AC99) is a standing OK scoped to FR98/FR99: it covers updating existing mobile tests that assert only the old layout (the full-width "Delete all dead jobs" button above the list, the project row inside New job, preselection in that row) to FR98/FR99, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; mobile typecheck and the full mobile suite run once, at the end of the batch (AC99, M51zzzn). Phone only (C1, C2): no server change. Signals: none (C1/C2, about 2-3 production files, 2-3 worker tasks; one outcome plus its batch-closing check, as M51zzzc, M51zzze and M51zzzl). After it is DONE, M52 (AC50 amended 2026-10-26) is next: a read-only check that the bundle host serves the FR98/FR99 code (no server restart expected), then the phone run redone from step 0 reusing m52-ts.

Owns: FR99. Traces to: FR99, FR89, FR90, FR65, AC98, AC99, AC50.

### Architecture

C1, C2

### As-Built

.harness/as-built/M51zzzn.md — RECORDED: 10 of 13 files attributed, C1 (C2 context only), 1 edge; claim mismatches 1 (C2 claimed but no file in the change set constitutes it)

### Acceptance Criteria

- [x] **M51zzzn-AC1**: Mobile tests show New job has no project row of its own, and that with a ready project chosen in the Jobs filter, Create sends one request asking for the job in that project (AC98).
- [x] **M51zzzn-AC2**: Mobile tests show that with "All" chosen the New job form is hidden and "Pick a project to start a job" shows in its place, and that with a not-ready project (FR65) chosen the form is hidden and the not-ready wording shows (AC98).
- [x] **M51zzzn-AC3**: Mobile tests show that changing the filter changes the project the next job goes to, and that tapping a ready project on Projects opens Jobs with that project chosen and New job usable for it (FR89) (AC98).
- [x] **M51zzzn-AC4**: End of batch for AC97-AC98 (AC99): `cd mobile && bun run typecheck` and the full mobile `bun test` suite pass with counts recorded; no file under server/ or shared/ changes since M51zzzm's Baseline; every existing mobile test edited since M51zzzm's Baseline asserted only the old layout (the full-width button above the list, the project row inside New job, preselection in that row) and each such edit is listed by commit in requirements Decisions.

### Baseline

7bea88bd722d196851813009df575b6df33df9af on m51zzzn-new-job-uses-filter-project

### Evidence

- M51zzzn-T1 — Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS; commit 22c1926a. Packet .harness/tasks/M51zzzn-T1.md; log .harness/evidence/M51zzzn-T1-verifier.log. New helper `newJobTarget` + `NEW_JOB_PICK_PROJECT_MESSAGE` (mobile/src/ui/jobsProjectFilter.ts); `newJobProjectAfterFilter`, `newJobProjectFromRoute` and the New job `project` state removed.
- M51zzzn-T2 — Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS. Packet .harness/tasks/M51zzzn-T2.md; logs .harness/evidence/M51zzzn-T2-batch.log, .harness/evidence/M51zzzn-T2-verifier.log.
- M51zzzn-AC1: new mobile/src/ui/newJobUsesFilter.test.ts "M51zzzn-AC1: the request goes to the filter's project" (one createJob for the ready filter project) + mobile/src/app-routing/jobsNewJobFilter.structure.test.ts "M51zzzn-AC1: no project row of its own and no separate New job project state".
- M51zzzn-AC2: newJobUsesFilter.test.ts "M51zzzn-AC2: All and not-ready projects hide the form" (exact "Pick a project to start a job"; "<name> is not ready for jobs yet.") + structure test "M51zzzn-AC2: the form is shown only for a form target".
- M51zzzn-AC3: newJobUsesFilter.test.ts "M51zzzn-AC3: changing the filter changes where the next job goes" (incl. project-tap route param for a ready project gives the form) + structure test "M51zzzn-AC3: the route parameter still sets the filter".
- M51zzzn-AC4: `bun run typecheck` exit 0; full mobile `bun test` 1191 pass / 0 fail across 90 files; `git diff --stat 562e3eb7..HEAD -- server shared` empty. Existing-test edits in the batch: M51zzzm none; M51zzzn T1 (22c1926a) five files, each removing/replacing only New job project-row/preselection assertions, listed in requirements Decisions (commit 740b5d43).

### Validation

- Focused (T1): `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsProjectFilter.test.ts src/ui/jobsLoadProjects.test.ts src/ui/projectJobsRoute.test.ts src/ui/jobsScreen.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/app-routing/keyboardHandling.test.ts src/ui/newJobUsesFilter.test.ts src/app-routing/jobsNewJobFilter.structure.test.ts && bunx tsc --noEmit` — exit 0, 109 pass / 0 fail across 10 files.
- End of batch (AC99): `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test` — exit 0, 1191 pass / 0 fail across 90 files; `git diff --stat 562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f HEAD -- server shared` — empty.

### Review


Cycle 1: PASS (tier Mid, model sonnet, reason REVIEW_FLOOR: T1 sonnet, T2 haiku); diff 7bea88bd..85bebf2b; per-criterion AC1/AC2/AC3/AC4 PASS; findings 0/0/0; reviewer reran full mobile suite 1191/0 over 90 files, mobile typecheck clean, server/shared diff since 562e3eb7 empty.

### Review Cycles

0

### Follow-ups

- Planned 2026-10-26 (after requirements commit 9f5a2043). Size/shape: 4 criteria (run it); shape OK (mobile tests over the Jobs and Projects screens plus the batch's full mobile suite; live proof is M52/AC50). Operational signals: none. Not split: one outcome (FR99) plus its batch-closing check (AC99), as M51zzzc paired FR91 with AC88.
- Ordering: Inserted after M51zzzl and before M52 on 2026-10-26 by the owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043: the M52 final phone run paused at 08:42 (before step 2) after the T6 restart; the owner asked for a smaller delete-all and one project choice on Jobs and chose to build them before the run is redone from step 0. Precedent M51zzza-M51zzzc, M51zzze and M51zzzf-M51zzzl (inserted before M52 after earlier sessions). Batch order M51zzzm (FR98 link, the smaller and independent change) -> M51zzzn (FR99 one project choice + AC99 end of batch) -> M52, ordered so the batch-closing full mobile suite runs after both changes.
- Two kept test titles still use old wording though their preselection assertions were removed under the AC99 OK: "M51zzza-AC4: choosing a filter preselects the New job project..." (jobsProjectFilter.structure.test.ts) and "M51zzzb-AC2: ... preselects once per value" (projectToJobs.structure.test.ts); renaming them is an existing-test edit beyond the OK.
- Create-sends-one-request and route-to-screen checks are pure-helper plus source-structure tests, not render tests; live proof is M52/AC50.
- While the project list is still loading (filter names a project not yet in the list) New job is hidden with no message.
