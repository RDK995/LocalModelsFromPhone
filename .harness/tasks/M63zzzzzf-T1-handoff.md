HANDOFF — M63zzzzzf T1 (written by the orchestrator; previous worker was INTERRUPTED at its turn limit and returned no report)

State persisted in the repository at 2026-11-13 16:53Z (uncommitted, on branch m63zzzzzf-plan-checks-job-wide, against baseline d25fca14 / code baseline dfb634b3):
- Modified (by the interrupted attempt): server/src/jobs/jobs.ts, planAccept.ts, splitScenarioPlace.ts, taskPlan.ts, taskPlanDerive.ts, taskPlanScenarioFiles.ts  (see `git diff -- server`)
- New: server/src/http/jobsPlanJobWideChecks.test.ts, .harness/evidence/M63zzzzzf-T1-red.log
- NOT written yet: .harness/evidence/M63zzzzzf-T1-inventory.md
- Unknown: whether the focused test groups, gate corpus, plan replay and typecheck pass; whether any existing assertions were changed (git diff shows no existing test file modified yet).

NOT yours, pre-existing, never touch or count: untracked server/fixtures/plan-replies/**, server/fixtures/red-tests/**, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, and everything under .harness/evidence/e2e/.

What to do: review the existing diff against the packet (do not trust it — re-read it), finish what is missing, run every Tests group in the packet (foreground, <=8 files each), apply the owner rule to any failing existing assertion, write the inventory file, and return. Be economical with turns: if you approach your limit, stop and return CONTINUE with a handoff file at .harness/tasks/M63zzzzzf-T1-handoff2.md saying exactly what is done and what remains.
