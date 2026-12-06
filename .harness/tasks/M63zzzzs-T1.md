TASK M63zzzzs-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure path-finding helper plus plan-check wiring; small blast radius, clear test oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzs-rules.txt first and follow it exactly.

Goal:
The feature plan is turned down when any job's request names a path in one of the harness's own folders (TypeScript: features/, node_modules/, .git/; Python: features/, .venv/, .git/), with a plain reason naming the job, the path and a place outside the folder, so the model re-plans through the existing plan retry before checks are asked for. This task is FR215 part (1) only. Part (2) (the call-the-function menu blank) is a separate task; do NOT touch it.

Relevant Requirements:
- FR215 and AC214 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines ~4309-4347 and ~6100-6106). Read in full.
- Milestone: /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, section "## M63zzzzs" (~lines 3830-3877): Outcome, Acceptance Criteria, Follow-ups.
- Diagnosis: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T11-29-24-017Z-g48dmq/diagnosis.md (steps 1 and 2; you build step 1 here).

Acceptance Criteria (M63zzzzs-AC1..AC4, plus your share of AC6):
- AC1: Run 2026-11-12T11-29-24-017Z-g48dmq's job list (from /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T11-29-24-017Z-g48dmq/feature.json, its job_list / plan field — that folder is NOT tracked by git, so copy the exact job list into a committed fixture, e.g. server/fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json, in whatever shape validateFeaturePlan takes) through validateFeaturePlan is turned down with a reason naming job 2, "features/word-count.feature", "features/" and a place outside it; with jobs 2 and 3 removed the same plan is accepted unchanged.
- AC2: Requests naming features/steps/x.steps.ts, ./features/a.feature, `features/` in backticks, node_modules/x/index.js or .git/config are turned down for a TypeScript feature; for a Python feature .venv/lib/x.py and features/a.feature are turned down and node_modules/x is not; a request that only says "features" (no "/") or names src/features/list.ts is accepted; validateFeatureReplan turns down a new job naming features/ the same way.
- AC3: The folder lists the plan check uses are the same exported values checkBlank's "path" and "pypath" cases use (one definition in checkMenu.ts, imported by featurePlan.ts; a test asserts identity, e.g. toBe on the imported constants, and that checkBlank still turns down a features/ path); checkBlank's existing path tests pass unchanged.
- AC4: runFeaturePlan with a scripted model whose first plan reply has a job naming features/word-count.feature and second reply has none accepts the second plan on try 2, records the first refusal with the new reason, and asks for checks only on the accepted plan. Copy the scripted-model / deps pattern from an existing runFeaturePlan test (grep for runFeaturePlan in server/src/**/*.test.ts, e.g. featurePlan.test.ts or src/http/featureJobs.test.ts).
- AC6 (your share): no changed or removed expect line in any existing test file; no prompt or schema change; plan replay keeps every accepted id and red replay gets none wrong outside known-wrong.json (report score lines before and after); typecheck passes.

Design (from the milestone; follow it):
1. server/src/jobs/checkMenu.ts: export the two folder lists once, e.g. `export const TS_HARNESS_FOLDERS = ["features", "node_modules", ".git"] as const;` and `export const PY_HARNESS_FOLDERS = ["features", ".venv", ".git"] as const;` and use them in checkBlank's "path" case (~line 499) and "pypath" case (~line 545) in place of the inline arrays. checkBlank's behaviour and messages stay byte-for-byte the same.
2. A new pure exported helper (in checkMenu.ts or featurePlan.ts), e.g. `harnessFolderPaths(text: string, folders: readonly string[]): string[]`: finds tokens that start with one of the folders followed by "/" (e.g. features/word-count.feature, features/steps/x.steps.ts, bare features/), optionally after "./", and optionally inside quotes or backticks; the token must start at the beginning of the text or after whitespace, a quote, a backtick, "(" or similar — NOT after another path character, so src/features/list.ts does not match; "features" without "/" does not match. Return the paths as written (without the leading "./"? — keep it as written in the request, but at least the folder path must appear in the reason), deduped, in order.
3. server/src/jobs/featurePlan.ts: validateFeaturePlan (~123) and validateFeatureReplan (~277) take an optional language argument (TypeScript list when omitted; Python list when the language is python — check how featureMenuOf picks the language and use the same test). After the existing job checks pass, if any job's request names such a path, return the existing refusal shape with a plain reason like: `job 2 asks for "features/word-count.feature", which is in the harness's own checks folder (features/); put the project's own files and tests outside features/, such as "src/wordCount.test.ts"`. For node_modules/, .git/, .venv/ use a fitting phrase (e.g. "the harness's own folder (node_modules/)") and a sensible outside example ("src/..."; for Python "src/kit/..." or similar). Job numbering must match how other plan refusals number jobs (1-based "job 2" for the second job; for validateFeatureReplan follow its existing numbering with fromIndex). Note validateFeaturePlan already has an unused `_library?: string[]` second parameter — keep it and add the language as a further optional parameter (or check call sites and choose the least disruptive signature); do not break existing callers.
4. runFeaturePlan (~636) passes feature.language to validateFeaturePlan (call at ~843); the replan path that calls validateFeatureReplan passes it too. The refusal goes through the existing plan retry (MAX_FEATURE_PLAN_ATTEMPTS unchanged).
5. New tests in a NEW file server/src/jobs/featurePlanHarnessFolders.test.ts covering AC1-AC4.

Relevant Files:
- server/src/jobs/checkMenu.ts (checkBlank 492-577; "path" 494, "pypath" 539)
- server/src/jobs/featurePlan.ts (validateFeaturePlan 123, validateFeatureReplan 277, runFeaturePlan 636, call 843)
- server/src/jobs/featurePlan.test.ts, server/src/jobs/checkMenuBlanks.test.ts (existing patterns; do not change their assertions)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (only the folder-list export, its use in "path"/"pypath", and the helper if you put it there)
- server/src/jobs/featurePlan.ts
- server/src/jobs/featurePlanHarnessFolders.test.ts (new)
- server/fixtures/feature-plans/ (new fixture file for AC1)
- any other caller of validateFeaturePlan / validateFeatureReplan ONLY if needed to pass the language (list it in your return)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. Do not change unrelated behaviour.
- Existing tests' assertions unchanged. If an existing test fails because its made-up plan reply names such a path, you may edit that made-up reply with assertions unchanged (class-level OK) and must list it; any expect line change is a stop: return BLOCKED naming file:line and received value.
- Unchanged: the checks call, checks fix-up and their retries, checkBlank's rules and messages, every other plan check, the `text` blank and every menu entry, prompts and schemas.
- Red -> Green: write the new tests first and see them fail, then implement.

Tests:
- cd server && bun test src/jobs/featurePlanHarnessFolders.test.ts src/jobs/featurePlan.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPython.test.ts
- cd server && bun test src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksMenu.test.ts src/http/featureChecksPutInMenu.test.ts src/http/featureJobs.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Replay score/summary lines before and after
- Any edited made-up model answer in an existing test (file:line) — assertions unchanged
- Unresolved issues
- Terminal status: PASS, FAIL, BLOCKED or CONTINUE (with handoff path .harness/tasks/M63zzzzs-T1-handoff.md)
