## M63zzzzzzu — When a job is waiting for something the phone has no card for, the job page says so and offers Carry on and Stop

Status: DONE

### Outcome

FR257 (phone half of AC256). Second part of the planning split of FR257 (see M63zzzzzzt). The safety net agreed from the second tab of the prototype https://claude.ai/artifact/S63sYjYEKRkqNpAhTaVvKA: on the job page (mobile/src/app/job/[id].tsx), when the job is `waiting_for_you` and no other waiting card would render (`waiting_for` is a value the phone does not know, or a known value whose pending item is missing or already decided: `pendingPackage`, `pendingLibraryStep` or the M63zzzzzzs question card returning nothing), a card says "This job is waiting for an answer, but this version of the app doesn't know how to show it." with the time it started waiting and the server's `waiting_for` value, and offers Carry on (the M63zzzzzzt route; not for "answers" or "approval") and Stop (the existing stop route, FR73). FR257 is owned in state by M63zzzzzzt; this part traces it. Size/shape: 4 criteria; real entry point is the app server client calls and the job page render; no complexity signal (phone only).

Owns: none (traces only). Traces to: FR257, AC256, FR73. Depends on: M63zzzzzzt.

### Architecture

C1, C2

### As-Built

- .harness/as-built/M63zzzzzzu.md — RECORDED: C1, C2 observed (C4 context for carry-on edge); 8 of 8 files attributed; 2 edges; 1 claim mismatch (C1 Location mobile/app/ vs mobile/src/app/)

### Acceptance Criteria

- [x] **M63zzzzzzu-AC1**: A job that is `waiting_for_you` with a `waiting_for` value the phone does not know, or with "package", "library_step" or "task_question" whose pending item is missing or already decided, shows the can't-show card with the text "This job is waiting for an answer, but this version of the app doesn't know how to show it.", the time it started waiting and the raw `waiting_for` value; it does not show when the package, library-step or question card renders (FR257 (1)).
- [x] **M63zzzzzzu-AC2**: Carry on is shown for every `waiting_for` value except "answers" and "approval" and posts to `POST /v1/jobs/{id}/carry-on` through the app server client; afterwards the page shows the job's new state and the job log shows the `carried_on_without_answer` line (FR257 (2), (4)).
- [x] **M63zzzzzzu-AC3**: Stop uses the existing stop route (the client's `stopJob`), is shown when the server allows stop for that state, and afterwards the page shows the new state and the log records the stop (FR257 (3), (4)).
- [x] **M63zzzzzzu-AC4**: No server file changes from Baseline; existing test assertions unchanged; mobile typecheck passes and the focused tests pass with counts recorded (AC256, phone half).

### Baseline

f7f993c42bee569a4fdd67764a978e90da7193d6 on m63zzzzzzu-cant-show-card

### Evidence

Tasks:
```
T1 — carryOnJob client call, cantShowWait helper, carryOn action, log line   Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — db9cee1f
T2 — job page can't-show card, Carry on, Stop                                Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — c8ae8e48
```
Packets: .harness/tasks/M63zzzzzzu-T1.md, .harness/tasks/M63zzzzzzu-T2.md. Logs: .harness/evidence/M63zzzzzzu-T1-worker.log, -T1-verifier.log, -T2-worker.log, -T2-verifier.log.

- AC1: `cantShowWait` in mobile/src/ui/jobsScreen.ts; tests mobile/src/ui/jobsScreen.test.ts:953-996 (unknown value with exact text, updated_at and raw value; package / library_step / task_question missing or decided show it, undecided do not; answers / approval with nothing pending; not waiting). Page card testIDs `job-cant-show`, `-text`, `-since`, `-waiting-for` in mobile/src/app/job/[id].tsx, structure test mobile/src/app-routing/jobsScreens.structure.test.ts:283.
- AC2: `carryOnJob` in mobile/src/api/client.ts, mobile/src/api/clientJobCarryOn.test.ts:17 (POST /v1/jobs/<id>/carry-on, `{}` / `{"confirm":true}`, 409 wrong_state); `carryOn` action jobsScreen.test.ts:999-1011; canCarryOn false for answers / approval jobsScreen.test.ts:982-987; Carry on button through `runConfirmable` (applies the new job) jobsScreens.structure.test.ts:293; log line "You carried on without an answer" mobile/src/ui/jobProgress.test.ts:140.
- AC3: canStop = `jobActions(job).stop` jobsScreen.test.ts:995-996; `job-cant-show-stop` guarded by canStop calling `apply(await stop(clientRef.current, job.id))` as the existing Stop, structure test in the FR257 describe; existing "You stopped the job" log line. See Follow-ups: the server never allows Stop on a waiting job today.
- AC4: `git diff f7f993c4 c8ae8e48 -- server shared` is 0 lines; verifiers report test diffs additions only (T1 adds three import names); mobile tsc exit 0; focused counts under Validation.

### Validation

`cd mobile && bun test src/api/clientJobCarryOn.test.ts src/ui/jobsScreen.test.ts src/ui/jobProgress.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts && bun run typecheck`, plus `git diff f7f993c4 HEAD -- server shared` must be empty — the reviewer runs it once. Per-task verifier runs: T1 exit 0, 103 pass 0 fail (3 files), tsc exit 0; T2 exit 0, 131 pass 0 fail (3 files), tsc exit 0. Focused subset only, per owner instruction.

### Review

- Cycle 1 (whole milestone, f7f993c4..8d51c600): PASS, tier Mid, model sonnet (MID_TASK_IN_DIFF: T1, T2 Mid/sonnet). Per-criterion AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran 5 focused mobile test files: 144 pass, 0 fail, 993 expect() calls; mobile tsc clean; server/shared diff empty. Full suite not run (owner focused-tests rule).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-19 (FR257 phone half). 4 criteria; no complexity signals.
- Interpretation (recorded at planning): "shown when the server allows stop for that state" uses the phone's existing rule for when Stop is offered on a waiting job; no new server field.
- Stop on the can't-show card: the server allows Stop only for a running job (server/src/jobs/jobActions.ts `stop` case, FR73), so `actions.stop` is false for every `waiting_for_you` job and the card's Stop button does not show today; it appears only if the server starts allowing it. In practice the card offers Carry on (plus the page's existing Cancel). A server change to allow stopping a waiting job is out of scope here (AC4) — owner's call.
- Waiting time on the card uses `job.updated_at` (JobView has no separate waiting-since field); interpretation recorded at implementation.
- Archiving: milestones.md is ~4880 lines after archiving M63zzzzzzs; the rest is archive stubs plus M64 onward (BLOCKED/TODO, not archivable).
