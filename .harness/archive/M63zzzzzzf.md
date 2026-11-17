## M63zzzzzzf — Known-good replies for the two screen test features, built with React on the screen kit, are saved and each replays through the real test server to done with no refusal

Status: DONE

### Outcome

Second part of FR244 (AC243); split at M63zzzzzze (signals recorded there). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). FR244 (1) for e2e-front-end-screen and e2e-list-screen (.harness/e2e/test-features.json): Claude writes a correct reply for every model step of a full run of each, in the formats the server accepts, built with React on the FR242 screen kit (the server lays the kit before job 1 and asks no framework question, M63zzzzzza / M63zzzzzzb), saved under `.harness/e2e/known-good/<feature>/` with a README naming the commit. Each replays with the M63zzzzzze command to done with no refusal in under 15 minutes. A test checks the known-good folder matches the test features list (one folder per feature, README naming a commit, each reply parses in its step's format). Real app unchanged. Planned tasks: T1 e2e-front-end-screen replies (Top: every step format, React on the kit); T2 e2e-list-screen replies (Top); T3 known-good folder test (Cheap); T4 both replays, timings, AC checks and focused groups (Mid). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: none (traces only). Traces to: FR244, AC243, FR242, FR221. Depends on: M63zzzzzze.

### Architecture

C9

### As-Built

.harness/as-built/M63zzzzzzf.md — RECORDED: C9 observed; 0 edges; 2/89 files attributed; claim mismatches 1 (C9 location server/scripts vs ops/, covered by D-M63zi-1/D-M63zs-1)

### Acceptance Criteria

- [x] **M63zzzzzzf-AC1**: Replies: `.harness/e2e/known-good/e2e-front-end-screen/` and `.harness/e2e/known-good/e2e-list-screen/` each hold a reply for every model step a full run asks for, React on the screen kit, with a README naming the commit (AC243, FR244 (1)).
- [x] **M63zzzzzzf-AC2**: The e2e-front-end-screen replay ends done with no refusal on the current code in under 15 minutes, the run showing the kit commit before job 1 and no framework question (time and result file in Evidence) (AC243, FR244 (2), FR242).
- [x] **M63zzzzzzf-AC3**: The e2e-list-screen replay ends done with no refusal on the current code in under 15 minutes (time and result file in Evidence) (AC243, FR244 (2)).
- [x] **M63zzzzzzf-AC4**: A test (e.g. server/scripts/e2e-known-good.test.ts) checks one known-good folder per feature in test-features.json, each with a README naming a commit and replies that parse in their step's format; no server/src change from Baseline; existing test assertions unchanged; server typecheck and the focused groups pass with counts recorded (AC243, FR244 (4)).

### Baseline

24ff7359 on m63zzzzzzf-screen-known-good

### Evidence

- M63zzzzzzf-AC1: T1 ad3957cd .harness/e2e/known-good/e2e-front-end-screen/ (manifest 17 steps, 14 replies, 8 not_asked; src/App.tsx + src/App.test.tsx with @testing-library/react; README names 24ff7359) - .harness/evidence/M63zzzzzzf-T1-verifier.log
- M63zzzzzzf-AC1: T2 e1c4b48f .harness/e2e/known-good/e2e-list-screen/ (manifest 17 steps, 14 replies, 8 not_asked; React list in src/App.tsx, 5 unit tests; README names 24ff7359) - .harness/evidence/M63zzzzzzf-T2-verifier.log
- M63zzzzzzf-AC2: cd server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen: exit 0 PASS, durationMs 10789, refusals 0, model failures 0, unused 0; screen_kit_set 19:22:03.985Z before job 1 created 19:22:04.047Z; framework 0 in model-messages - .harness/evidence/e2e/replay-2026-11-16T19-22-01-330Z-3b3fdb/replay.json, .harness/evidence/M63zzzzzzf-T4-validation.log (also verifier run sj0xe9 10419 ms)
- M63zzzzzzf-AC3: cd server && bun scripts/e2e-replay.ts --feature e2e-list-screen: exit 0 PASS, durationMs 10101, refusals 0, model failures 0, unused 0 - .harness/evidence/e2e/replay-2026-11-16T19-22-14-304Z-cnin3s/replay.json, .harness/evidence/M63zzzzzzf-T4-validation.log (also verifier run vbxlkq 10821 ms)
- M63zzzzzzf-AC4: T3 712557e4 server/scripts/e2e-known-good.test.ts 5 pass; 6-file focused group (e2e-known-good, e2e-scripted-model, e2e-replay, e2e-replay-verdict, e2e-replay-planted, e2e-scripted-model-notasked) 28 pass 0 fail 98 expects; typecheck exit 0; git diff 24ff7359 HEAD -- server/src kits empty; no removed expect( lines; only server file changed is the new test - .harness/evidence/M63zzzzzzf-T4-validation.log
- Tasks: T1 Top (opus), CROSS_CUTTING, attempt 4 PASS, ad3957cd; T2 Top (opus), CROSS_CUTTING, attempt 4 PASS, e1c4b48f; T3 Cheap (haiku), attempt 1 PASS, 712557e4; T4 Cheap (haiku), attempt 1 PASS (validation only, no code), 20cdc47b. Packets .harness/tasks/M63zzzzzzf-T1..T4.md.

### Validation

- `cd server && bun test scripts/e2e-known-good.test.ts scripts/e2e-scripted-model.test.ts scripts/e2e-replay.test.ts`
- `cd server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen`
- `cd server && bun scripts/e2e-replay.ts --feature e2e-list-screen`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS, scope SUBSTANTIVE whole milestone (24ff7359..36371af7), tier Top (opus: T1, T2 routed Top); AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran: focused groups 28 pass, front-end-screen replay 2ya279 exit 0 10185 ms (kit before job 1, no framework question), list-screen replay oxj5wq exit 0 10202 ms, typecheck 0; log .harness/evidence/M63zzzzzzf-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-16 from FR244 (requirements commit b28620aa); second of three FR244 milestones. 4 criteria; no new signals.
- The replay takes minutes, over the shell's ~180 s foreground limit; it is a script run, not a bun test group, so the build runs it as one command whose exit it is told of (writing its result file in the run folder) and reads the result when it ends; the never-backgrounded rule for bun test groups is unchanged.
- If the current code refuses a known-good reply that is in the step's accepted format, that is a wrong refusal by a server gate: the build records gate, step and reason and stops for the owner (fix it here or as its own milestone) rather than changing a gate unasked or bending the reply to fit.
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
- Archived settled M63zzzzzzda to .harness/archive/M63zzzzzzda.md at phase open (milestones.md 4840 -> 4790 lines; archive 61 lines = 62-line section less trailing blank; stub 12 lines). The file stays far over 400 lines because the remaining unarchived entries are the most recently settled, active, TODO and BLOCKED milestones.
- Size/shape check at pick-up: 4 criteria; AC2/AC3 exercised through the replay CLI; complexity signals none.
- Observed (not a failure): the runner recorded the replies' suggested option as the feature-question answer rather than "Keep it simple" in both screen replays; the replays pass regardless.
- No wrong refusal by any server gate came up; no existing expect line changed.
