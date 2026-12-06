TASK — M63zzzzzzt T1: one source for the `waiting_for` values, and `no_answer` as a decision kind (types only)

Tier: Cheap (haiku). Routing: { tier: Cheap, model: haiku, reason_code: BOUNDED_LOW_RISK, detail: "type-only change with stated shape; typecheck is the oracle" }

Goal:
(a) Make the server's `Job.waiting_for` type built from one exported runtime list, and (b) add the decision kind `no_answer` to package requests, library-step requests and task questions, in server/src/jobs/jobStore.ts and shared/api.ts. No behaviour change. A later task (T2) adds the route that records `no_answer`.

Relevant Requirements:
FR257 (2) — .harness/requirements.md lines 5622-5638; AC256 lines 7638-7643. Milestone M63zzzzzzt-AC4 (and the "one source" part of AC3) in .harness/milestones.md section "## M63zzzzzzt".

Acceptance Criteria:
- In server/src/jobs/jobStore.ts add, near the `Job` interface (~line 240-250):
  `export const WAITING_FOR_VALUES = ["answers", "approval", "package", "library_step", "task_question"] as const;`
  `export type WaitingFor = (typeof WAITING_FOR_VALUES)[number];`
  with a one-line doc comment (FR257: every value the route `POST /v1/jobs/{id}/carry-on` must handle). Change `Job.waiting_for` (~line 249) to `WaitingFor | null`. The set of values must be exactly the existing five, in that order.
- jobStore.ts `PackageRequest.decision` (~line 149): kind union gains `"no_answer"` -> `{ kind: "allow" | "refuse" | "unanswered" | "auto_allowed" | "no_answer"; at: string } | null`. Update its doc comment to mention `"no_answer"`: FR257, the owner carried on without answering.
- jobStore.ts `LibraryStepRequest.decision` (~line 168): kind union gains `"no_answer"` (keep `reason?`). Doc comment mention likewise.
- jobStore.ts `TaskQuestion.decision` (~line 193): add a variant `| { kind: "no_answer"; at: string }`. Doc comment mention likewise.
- shared/api.ts: the same three additions to the view types (~line 304 package decision, ~line 320 library-step decision, ~line 339 task-question decision). Do NOT change shared/api.ts `waiting_for` (~line 370).
- If adding the kinds causes a type error anywhere (an exhaustive switch, a `Record<kind, ...>`), fix it minimally in that file so it typechecks, and list the file; do not change behaviour for existing kinds. If such a fix would need to be in a test file's expect line, stop and return BLOCKED naming file:line.
- Server and mobile typecheck both pass.

Relevant Files:
- server/src/jobs/jobStore.ts (~140-200, ~240-256)
- shared/api.ts (~294-341, ~370)

Files Allowed To Change:
- server/src/jobs/jobStore.ts
- shared/api.ts
- any non-test server/src or mobile/src file ONLY if needed to fix a type error caused by the new kinds (list each)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests; do not change or delete any existing `expect` line.
- Never git stash, never commit. Run commands in the foreground only, never in the background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
