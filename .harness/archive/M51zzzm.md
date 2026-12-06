## M51zzzm — On the Jobs screen, "Delete all dead jobs" is a small link after the last job and still deletes only the filter's dead jobs after one confirmation

Status: DONE

### Outcome

FR98 (owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043). Owner quote: "Need to remove delete all dead jobs this is a huge button that will be rarely pressed." On the Jobs screen (mobile/src/app/jobs.tsx, logic in mobile/src/ui/jobsScreen.ts) the full-width "Delete all dead jobs" button above the job list (M51zzzj) becomes a small text link after the last job, reached by scrolling to the end of the list, and shown in the same place when the current filter has no jobs. Its behaviour is FR96's unchanged: one confirmation naming the current filter, deletes every dead job shown under that filter (all projects under "All") through M51zzzi's route, then reports how many, or that there were none. Existing tests: the owner OK of 2026-10-26 (AC99) is a standing OK scoped to FR98/FR99: it covers updating existing mobile tests that assert only the old layout (the full-width "Delete all dead jobs" button above the list, the project row inside New job, preselection in that row) to FR98/FR99, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; mobile typecheck and the full mobile suite run once, at the end of the batch (AC99, M51zzzn). Phone only (C1, C2): no server change. Signals: none (C1/C2, about 1-2 production files, 1-2 worker tasks, one outcome).

Owns: FR98. Traces to: FR98, FR96, FR90, AC97, AC50.

### Architecture

C1, C2

### As-Built

.harness/as-built/M51zzzm.md — RECORDED: 2 of 8 files attributed (6 unmapped incl. .harness/ and pre-existing untracked reports/research_notes), C1, 1 edge; claim mismatches 1 (C2 claimed but no file in the change set constitutes it)

### Acceptance Criteria

- [x] **M51zzzm-AC1**: Mobile tests show "Delete all dead jobs" is no longer a full-width button above the job list but a small text link after the last job, and that the link is present in the same place when the current filter has no jobs (AC97).
- [x] **M51zzzm-AC2**: Mobile tests show the link keeps FR96's behaviour: one confirmation naming the current filter, one request limited to the filter's dead jobs (no project on "All"), then the returned count or the no-dead-jobs wording, and declining the confirmation sends nothing (AC97).
- [x] **M51zzzm-AC3**: No file under server/ or shared/ changes between Baseline and HEAD, and every existing mobile test edited since Baseline asserted only the old layout (the full-width button above the list) and is listed by commit in requirements Decisions (AC99 scope).

### Baseline

562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f on m51zzzm-delete-all-small-link

### Evidence

- M51zzzm-T1 — Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS; commit 8fa06bad. Packet .harness/tasks/M51zzzm-T1.md; logs .harness/evidence/M51zzzm-T1-worker.log, .harness/evidence/M51zzzm-T1-verifier.log.
- M51zzzm-AC1: new mobile/src/app-routing/jobsDeleteDeadLink.structure.test.ts tests 1-3 — link and message in an unconditional ListFooterComponent, not in ListHeaderComponent; styles.link/linkText (fontSize 14 < button 16), no button background; ListEmptyComponent kept.
- M51zzzm-AC2: same file tests 4-7 — onPress handleDeleteDead, one confirmDeleteDead(askWithAlert(...), clientRef.current, filter); behavioural: one prompt naming the filter, one request carrying "demo"/null, "Deleted 2 dead jobs." / "There are no dead jobs to delete.", decline sends nothing. Existing jobsDeleteDead.structure.test.ts and jobDelete.test.ts unchanged and passing.
- M51zzzm-AC3: git diff 562e3eb7..8fa06bad touches only mobile/src/app/jobs.tsx, the new test file and .harness/; no server/ or shared/ file; no existing test edited (nothing to list in Decisions).

### Validation

- Focused (reviewer reruns): `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing src/ui/jobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 src/app/jobs.tsx src/app-routing/jobsDeleteDeadLink.structure.test.ts` — exit 0, 110 pass / 0 fail across 17 files, tsc clean, eslint clean (.harness/evidence/M51zzzm-T1-verifier.log). Full mobile suite deferred to M51zzzn (AC99).

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason REVIEW_FLOOR: T1 haiku only); diff 562e3eb7..cd5b6889; per-criterion AC1/AC2/AC3 PASS; findings 0/0/0; reviewer reran focused mobile 110/0 over 17 files, mobile typecheck and eslint clean; full mobile suite deferred to M51zzzn (AC99).

### Review Cycles

0

### Follow-ups

- Planned 2026-10-26 (after requirements commit 9f5a2043). Size/shape: 3 criteria (run it); shape OK (mobile tests over the Jobs screen; live proof is M52/AC50, as M51zzzj). Operational signals: none. Not split: one outcome.
- Ordering: Inserted after M51zzzl and before M52 on 2026-10-26 by the owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043: the M52 final phone run paused at 08:42 (before step 2) after the T6 restart; the owner asked for a smaller delete-all and one project choice on Jobs and chose to build them before the run is redone from step 0. Precedent M51zzza-M51zzzc, M51zzze and M51zzzf-M51zzzl (inserted before M52 after earlier sessions). Batch order M51zzzm (FR98 link, the smaller and independent change) -> M51zzzn (FR99 one project choice + AC99 end of batch) -> M52, ordered so the batch-closing full mobile suite runs after both changes.
- Footer rendering with an empty filter is asserted structurally (unconditional ListFooterComponent; React Native renders it after ListEmptyComponent), not by a render test; live proof is M52/AC50.
- Milestones file is ~2290 lines although older settled milestones are already archived stubs; a more compact stub format would be needed to get under 400.
