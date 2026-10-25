## M51zzzc — The project-name warning appears only for a bad name or an empty Create, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR91 and AC88 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner screenshot 02-create-form-keyboard-open.png (.harness/evidence/M52/owner-session-2026-10-25/) shows "Use only letters, numbers and dashes in the name (up to 64)." before anything is typed. On the Projects screen that message is not shown while the name box is empty and untouched; it appears only when the box holds text that breaks FR64's naming rule, or when Create is tapped with the box empty; server-side refusals are shown as today. Then the end of the batch for AC86-AC87 (AC88): mobile typecheck and the full mobile `bun test` suite pass with counts recorded, and the batch diff from M51zzza's Baseline changes no server file (so no server suite is owed). Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests for FR91; the full mobile suite runs once here for the batch (AC88). Phone only (C1): no server file changes, no live action, no restart. Third of three milestones from that decision; signals: none (C1, about 2-3 files, 2 worker tasks, one outcome plus its batch-closing check). After it is DONE, M52 (AC50 amended) is next.

Owns: FR91. Traces to: FR91, AC87, AC88, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zzzc.md — RECORDED: 4 of 7 files attributed, C1 observed, 1 edge; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzzc-AC1**: Mobile tests show the naming message "Use only letters, numbers and dashes in the name (up to 64)." is absent while the name box is empty and untouched, and absent for a valid name.
- [x] **M51zzzc-AC2**: Mobile tests show the naming message is present when the box holds a name that breaks FR64's rule, and present after Create is tapped with the box empty.
- [x] **M51zzzc-AC3**: Mobile tests show a server-side create refusal is still shown as before.
- [x] **M51zzzc-AC4**: End of batch for AC86-AC87 (AC88): `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <M51zzza Baseline> HEAD -- server` is empty.

### Baseline

4f5b389544ee17630f552fb412f8f4f9560b8df8 on m51zzzc-name-warning-waits (tree clean apart from three untracked owner research files under reports/ and research_notes/, left untouched and uncommitted)

### Evidence

- T1 (FR91 name warning) - Mid (ORDINARY_IMPLEMENTATION: pure helper plus React Native state wiring; screen oracle structural only), attempt 3, PASS; verifier PASS 134/0 across 7 files + typecheck 0, no existing test edited. Commit ca0afd7. Packet .harness/tasks/M51zzzc-T1.md; evidence .harness/evidence/M51zzzc-T1-worker.log, .harness/evidence/M51zzzc-T1-verifier.log.
- T2 (AC88 batch end) - Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS (re-ran typecheck + full suite and the server/shared diff). Packet .harness/tasks/M51zzzc-T2.md; evidence .harness/evidence/M51zzzc/, .harness/evidence/M51zzzc-T2-verifier.log.
- M51zzzc-AC1: projectNameWarning.test.ts 'M51zzzc-AC1: absent for an empty untouched box and for valid names'; projectNameWarning.structure.test.ts 'M51zzzc-AC1: imports and calls projectFormMessage and renders its result, not raw createError' (commit ca0afd7, .harness/evidence/M51zzzc-T1-verifier.log)
- M51zzzc-AC2: projectNameWarning.test.ts 'M51zzzc-AC2: present for a rule-breaking name and after Create on an empty box'; projectNameWarning.structure.test.ts 'M51zzzc-AC2: createTappedEmpty is set on an empty-name Create and reset on success' (commit ca0afd7)
- M51zzzc-AC3: projectNameWarning.test.ts 'M51zzzc-AC3: a server refusal with a valid name is still shown' and 'M51zzzc-AC3: submitNewProject still maps a server refusal to its message'; projectNameWarning.structure.test.ts 'M51zzzc-AC3: server refusals still go to createError' (commit ca0afd7)
- M51zzzc-AC4: T2 at ca0afd7: `cd mobile && bun run typecheck` exit 0; full mobile `bun test` 1069 pass, 0 fail, 15583 expect() calls, 71 files, exit 0 (worker and verifier each ran it); `git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- server shared` empty (.harness/evidence/M51zzzc/typecheck.log, mobile-full-suite.log, batch-diff.log, .harness/evidence/M51zzzc-T2-verifier.log)

### Validation

- `cd mobile && bun test src/ui/projectNameWarning.test.ts src/app-routing/projectNameWarning.structure.test.ts src/ui/projectsScreen.test.ts src/app-routing/keyboardHandling.test.ts src/app-routing/projectToJobs.structure.test.ts src/ui/screenLook.test.ts src/api/errorMessages.test.ts && bun run typecheck`
- AC4 (batch end, AC88): `cd mobile && bun run typecheck && bun test` (full mobile suite, foreground); from the repo root `git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- server shared` (expect empty)

### Review
- Cycle 1: PASS (Mid tier, sonnet reviewer; diff 4f5b389..51fa51f; per-criterion AC1-AC4 PASS; findings 0/0/0; validation re-run: mobile typecheck 0, full mobile bun test 1069 pass/0 fail across 71 files, git diff ce8183c..HEAD -- server shared empty, no pre-existing test edited; log .harness/evidence/M51zzzc-review.log).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-25 (after requirements commit 8a3978b). Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over its screens, as M51zu/M51zv; live proof on the iPhone is M52/AC50). Operational signals: none.
- Size/shape check 2026-10-25 (implementation open): 4 criteria (run it); shape OK (mobile test suite over the Projects screen logic and wiring, as M51zzza/M51zzzb); operational signals none. Archived M51zzza detail to `.harness/archive/M51zzza.md` at M51zzzc open (milestones.md 2112 -> 2065 lines: 59 section lines out, 12-line stub in; archive 58 lines without the trailing blank).
- Ordering: inserted after M51zzz and before M52 by the owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b: M51zzza (FR90: Jobs project filter, AC86 filter half) -> M51zzzb (FR89: tap a project on Projects to open its jobs, AC86 tap half) -> M51zzzc (FR91: name warning waits, AC87; AC88 end-of-batch mobile typecheck and full suite) -> M52 (AC50 amended: phone session redone from step 0, reusing m52-ts). Filter first because the tap destination is the filtered Jobs screen, so FR89 builds on FR90's filter.
