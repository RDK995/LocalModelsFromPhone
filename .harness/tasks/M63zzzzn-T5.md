TASK M63zzzzn-T5 — tighten two new run-together tests (FR210 (5)(a), AC1)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — test edits in a new (this milestone's) test file with assertions stated here.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all).

Goal: in server/src/jobs/planAcceptRunTogether.test.ts (added by this milestone in commit 8d255095; no other file):
1. Replace the `REQUEST` constant's text with the run's request VERBATIM — copy it exactly from .harness/tasks/M63zzzzn-T1.md (the
   paragraph after "The run's request (job 27d00832 ...):", starting "The src/ folder is still empty"). Keep every existing assertion.
2. Add a new `it(...)` "split mode cuts a covered entry apart" asserting the split-mode CUT case: context mode "split",
   parentTaskFiles ["a.ts", "b.ts"], reply tasks: task("Do a", ["a.ts"]), task("Do b", ["b.ts"]), task("Do both again", ["a.tsb.ts"]).
   Assert: result ok is true; exactly one event of kind "plan_paths_split"; its detail equals `task 3: "a.tsb.ts" -> a.ts, b.ts`;
   task 3's files equal ["a.ts", "b.ts"]. If the result is not ok for a reason unrelated to the run-together check (print reasons), adjust
   ONLY the fixture (goals/scenarios/number of tasks, keeping the joined entry "a.tsb.ts" and known names a.ts, b.ts) — never the assertions
   above — and say what you changed. If it cannot be made ok, return BLOCKED with the reasons printed.

Files Allowed To Change:
- server/src/jobs/planAcceptRunTogether.test.ts

Constraints: do not change any source file; do not remove or weaken existing assertions.

Tests:
- cd server && bun test src/jobs/planAcceptRunTogether.test.ts src/jobs/runTogetherPaths.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return: the worker Return contract; output to .harness/evidence/M63zzzzn-T5-worker.log.
