TASK M63zzv-T4 — Thread the Python keyed library and Python commands into the menu call sites

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — an existing optional argument threaded through four call sites plus a language-aware fallback; stated assertions.

Common rules: read .harness/tasks/M63zzv-common.txt first and obey it.

Context: T2 (2ae355ae) gave checkMenuProposal (server/src/jobs/checkMenu.ts) an optional opts.keyedLibrary: a Python library phrase used under a keyword it is not defined under is refused. T3 (a8f1362f) wired Python jobs/features onto the menu path but no caller passes keyedLibrary, and the job path's command fallback is TypeScript-only.

Goal:
1. Pass the existing `keyedLibrary` value (already computed for Python; undefined for TypeScript) as `keyedLibrary` in the checkMenuProposal opts at every menu call site: server/src/jobs/jobs.ts ~3939 (saved feature checks dropped from a menu job) and ~4045 (job proposal), and server/src/jobs/featurePlan.ts ~211 and ~259 (feature checks; the keyedLibrary parameter is already in scope there). Find them with `grep -n checkMenuProposal server/src/jobs/jobs.ts server/src/jobs/featurePlan.ts`.
2. In jobs.ts at those menu sites, the command fallback `project.commands ?? TYPESCRIPT_COMMANDS` must be language-aware: PYTHON_COMMANDS (server/src/jobs/createProject.ts) for a Python project (as featurePlan.ts already does after T3).
3. Add one test to server/src/http/jobsPythonCheckMenu.test.ts (new this milestone): through the job API, a Python job with checkMenu on whose scripted first proposal uses a project library phrase under a keyword it is not defined under (define a step in the project's features/steps/*.py under @given, use it in `when`) is refused with a reason naming the scenario and "not defined under When" (or the exact T2 wording — read checkMenu.ts), and the next scripted reply of valid menu picks is accepted.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featurePlan.ts
- server/src/http/jobsPythonCheckMenu.test.ts

Tests:
cd server && bun test src/http/jobsPythonCheckMenu.test.ts src/http/featuresPythonCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts src/jobs/featurePlanMenu.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result
- Unresolved issues
