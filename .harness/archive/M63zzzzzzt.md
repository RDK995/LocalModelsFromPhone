## M63zzzzzzt — A job waiting for a package, a library step or a task question can be carried on without an answer through POST /v1/jobs/{id}/carry-on, and every waiting value is covered by it

Status: DONE

### Outcome

FR257 (server half of AC256). Split at planning from FR257 on the outcome: this part is the new route, demonstrable through HTTP on its own; M63zzzzzzu is the phone card that uses it. Split signals: MULTIPLE_OUTCOMES (server route, phone card) with three subsystems touched (server, shared, phone) and the route resolving the in-memory waiters (`packageWaiters`, `libraryStepWaiters`, `questionWaiters` in server/src/jobs/jobs.ts ~938-944) by the same resolve-and-resume pattern as `answerPackage` / `answerLibraryStep` / `answerTaskQuestion` (~1610-1695), so no new lifecycle owner. New route `POST /v1/jobs/{id}/carry-on` (server/src/http/jobRoutes.ts beside the answer routes ~364-399): for a job `waiting_for_you` with `waiting_for` other than "answers" / "approval" and a live waiter, records the pending item's decision `{ kind: "no_answer", at }`, adds event `carried_on_without_answer` (detail: the waiting_for value) and resumes: a package as refused with the model told the owner gave no answer; a library step likewise; a task question with the model told the owner gave no answer and to choose the way it judges best. Otherwise 409 `wrong_state` with a plain reason. `no_answer` added to the package, library-step and task-question decision types (server/src/jobs/jobStore.ts ~149, ~168, ~193; shared/api.ts). A test lists every `waiting_for` value (jobStore.ts ~249: answers, approval, package, library_step, task_question) and checks the route handles each. Size/shape: 4 criteria; real entry point through HTTP.

Owns: FR257. Traces to: FR257, AC256, FR70, FR71, FR84, FR73. Depends on: M63zzzzzzs.

### Architecture

C4, C16

### As-Built

.harness/as-built/M63zzzzzzt.md — RECORDED: C4, C16 observed, plus shared/api.ts wire types (unclaimed) and C9 untracked e2e-runner-package.test.ts (pre-existing, not in milestone commits); 6 of 125 files attributed; 3 edges; 2 claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzzt-AC1**: Through HTTP, `POST /v1/jobs/{id}/carry-on` on a job waiting for a package records the pending request's decision `{ kind: "no_answer", at }`, adds event `carried_on_without_answer` with detail "package", resumes the job (state no longer `waiting_for_you`) and the model's next message says the owner gave no answer and the package was not added; the same for a library step (treated as refused, model told no answer was given) and a task question (model told the owner gave no answer and to choose the way it judges best) (FR257 (2)).
- [x] **M63zzzzzzt-AC2**: The route answers 409 `wrong_state` with a plain reason for a job not `waiting_for_you`, a job waiting for "answers" or "approval", a job whose pending item is already decided, and a job with no live in-memory waiter (for example after a restart); an unknown job id gets the same not-found reply as the other answer routes (FR257 (2)).
- [x] **M63zzzzzzt-AC3**: A test takes the full list of `waiting_for` values from one source the type is built from and checks the route for each: "answers" and "approval" are 409, every other value resumes, so a value added later without handling fails the test (FR257 (2)).
- [x] **M63zzzzzzt-AC4**: `no_answer` is a decision kind of package requests, library-step requests and task questions in server/src/jobs/jobStore.ts and shared/api.ts; existing test assertions unchanged; server and mobile typecheck pass and the focused tests pass with counts recorded (AC256, server half).

### Baseline

47e713e132dc7d302e87b6e8eaf6e54bf82fb9c2 on m63zzzzzzt-carry-on-route

### Evidence

Tasks:
```
T1 — WAITING_FOR_VALUES one source + no_answer decision kind   Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS — 4982ccf8
T2 — POST /v1/jobs/{id}/carry-on + jobsCarryOn.test.ts          Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — 31b7abeb
```
Packets: .harness/tasks/M63zzzzzzt-T1.md, .harness/tasks/M63zzzzzzt-T2.md. Logs: .harness/evidence/M63zzzzzzt-T1-worker.log, -T1-verifier.log, -T2-worker.log, -T2-verifier.log, M63zzzzzzt-reverify.log (fresh verifier on resume, 2026-11-20).

- AC1: server/src/http/jobsCarryOn.test.ts:186 (package), :204 (library step), :217 (task question) through HTTP — 200, running, decision no_answer with at, event carried_on_without_answer with detail, next model request carries the no-answer text.
- AC2: jobsCarryOn.test.ts:232 — 409 wrong_state with non-empty reason for not waiting, answers, approval, answered/repeat, no live waiter; unknown id 404 with the same error code as task-question.
- AC3: jobsCarryOn.test.ts:178 table `satisfies Record<WaitingFor, ...>`, :270 loops WAITING_FOR_VALUES (keys asserted equal); carryOn's exhaustive switch with `never` default at server/src/jobs/jobs.ts:1765.
- AC4: no_answer at server/src/jobs/jobStore.ts:149, :168, :193 and shared/api.ts:304, :320, :339; no existing test file changed in 47e713e1..31b7abeb; typecheck and focused counts under Validation.

### Validation

`cd server && bun test src/http/jobsCarryOn.test.ts src/http/jobsPackages.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLadder.test.ts src/http/jobsContainerTextQuestion.test.ts && bun run typecheck && cd mobile && bun run typecheck` — exit 0; 34 pass, 0 fail, 369 expect() across 5 files; server and mobile tsc exit 0 (at 31b7abeb; .harness/evidence/M63zzzzzzt-T2-verifier.log, re-verified .harness/evidence/M63zzzzzzt-reverify.log). Focused subset only, per owner instruction.

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_TASK_IN_DIFF: T2 Mid; T1 Cheap), diff 47e713e1..d27813f3, scope whole milestone. Per criterion AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran 5 focused test files 34/0 (369 expect() calls), server and mobile tsc exit 0 — .harness/evidence/M63zzzzzzt-review.log; full suite not run.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-19 (FR257). Split at planning into M63zzzzzzt (route) and M63zzzzzzu (phone card) on the outcome; this part owns FR257 in state, M63zzzzzzu traces it. AC256 is dealt between them: route, 409 and every-value test here; card, Carry on / Stop buttons and the phone checks in M63zzzzzzu.
- Interpretation (recorded at planning): the route uses the same guards as the existing answer routes (refused during a feature call; past-reply confirmation as they do). The "no answer" messages to the model are fixed server text, not a change to any existing prompt step.
- Orchestrator 2026-11-20: archived M63zzzzzzr to .harness/archive/M63zzzzzzr.md (milestones.md 4970 -> 4912 lines; the file stays long because of 360+ archived stubs).
- carryOn's 'already answered' branch (waiter present, pending decided) is not reached by any test: the answer methods change state and remove the waiter together, so the not-waiting_for_you check fires first. AC2's 409 is asserted for an answered job.
- T2 worker wrote the implementation before the test (no red run recorded).
- The task-question ladder's handling of NO_ANSWER_OPTION (neither stop nor widen) has no direct test; covered only indirectly by the AC1 task-question test needing the next attempt to run.
- Untracked files outside .harness/ that predate this milestone (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/, server/fixtures/) were left untouched.
