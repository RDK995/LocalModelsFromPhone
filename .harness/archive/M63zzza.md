## M63zzza — A test file named in the React component style (name.test.tsx, and the other JavaScript and TypeScript test names) is accepted as a test file, so a correct plan for a screen component is no longer refused

Status: DONE

### Outcome

FR171 (AC170). Fix loop round 4's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T23-43-21-112Z-g6w57k, diagnosis `.harness/evidence/e2e/2026-11-08T23-43-21-112Z-g6w57k/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 224121eb ("Create the TextInputForm React component") planned task 1 with test_file src/components/TextInputForm.test.tsx and unit_test_command "bun test src/components/TextInputForm.test.tsx"; isTestFile (server/src/jobs/taskGuards.ts ~line 47-50) only accepts /\.(test|spec)\.ts$/, test_*.py and *_test.py, so validatePlan (server/src/jobs/taskPlan.ts ~line 180) refused the correct plan three times with "is not a test file", the job went stuck and the feature paused; SOURCE_EXT (taskPlan.ts ~line 102) already accepts ts|tsx|js|jsx|mjs|cjs, so the two rules disagree. Fix: isTestFile accepts name.test.<ext> and name.spec.<ext> for ts, tsx, js, jsx, mjs, cjs (Python patterns kept); the extension list is shared with SOURCE_EXT so they cannot drift; the rejection hint (taskPlan.ts ~line 181) also names "name.test.tsx" and still says "not a test file". Other isTestFile users (skipped-test guard taskGuards.ts ~line 103, taskFailFirst.ts ~line 22, test-only-task check taskPlan.ts ~line 204-210) get the wider rule with no change of their own. Unchanged: every prompt, SOURCE_EXT's members, the rest of validatePlan. Recon (planning): taskGuards.test.ts:112-113 (a.test.ts/a.spec.ts/test_a.py/a_test.py true, a.ts false) and taskPlan.test.ts:371 (src/greet.ts -> "not a test file") stay true; no existing test uses a .test.js/.tsx/.jsx/.mjs/.cjs name. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files, taskGuards.ts and taskPlan.ts; 1 worker task; one outcome). New tests beside the existing ones (e.g. server/src/jobs/taskGuardsTestFileExt.test.ts). Built red, green, refactor. Focused tests (the new test plus src/jobs/taskGuards.test.ts, src/jobs/taskPlan.test.ts, src/jobs/taskFailFirst.test.ts, src/jobs/allowList.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR171. Traces to: FR171, AC170, FR137, FR141, FR150.

### Architecture

C16

### As-Built

.harness/as-built/M63zzza.md — RECORDED; 4 of 10 files attributed; components C16, C9 (uncommitted test file, claimed: no); 0 edges; 1 claim mismatch: C9 observed (uncommitted server/scripts/e2e-runner-package.test.ts) but not claimed

### Acceptance Criteria

- [x] **M63zzza-AC1**: isTestFile is true for src/components/X.test.tsx, a.spec.tsx, a.test.js, a.test.jsx, a.test.mjs, a.test.cjs and still for a.test.ts, a.spec.ts, test_a.py, a_test.py; false for src/components/X.tsx, a.ts, a.js; the JS/TS extension list is shared with SOURCE_EXT in taskPlan.ts (AC170 (a), FR171 (1)).
- [x] **M63zzza-AC2**: validatePlan with redGreen accepts a task with test_file src/components/X.test.tsx and unit_test_command "bun test src/components/X.test.tsx" (no "not a test file" reason); test_file src/components/X.tsx is still rejected with "not a test file" and a hint naming ".test.tsx" (AC170 (b), FR171 (1), (2)).
- [x] **M63zzza-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new test, src/jobs/taskGuards.test.ts, src/jobs/taskPlan.test.ts, src/jobs/taskFailFirst.test.ts, src/jobs/allowList.test.ts, in one foreground group) pass with counts recorded (AC170 (c), FR171 (3)).

### Baseline

b457c1fb8bbc5562c5288b2f303865cc8a39cfbe on m63zzza-tsx-test-file-names

### Evidence

- T1 (Cheap haiku, attempt 1, PASS; commit 6a3cd744): server/src/jobs/taskGuards.ts exports JS_TS_EXTS (ts, tsx, js, jsx, mjs, cjs) and isTestFile accepts name.(test|spec).<ext> for them (Python patterns kept); server/src/jobs/taskPlan.ts builds SOURCE_EXT from "py" plus JS_TS_EXTS (same members) and the "is not a test file" hint names "name.test.tsx"; tests server/src/jobs/taskGuardsTestFileExt.test.ts (new). Verifier .harness/evidence/M63zzza-T1-verifier.log: focused group 118/0 exit 0, typecheck exit 0.
- M63zzza-AC1: taskGuardsTestFileExt.test.ts 'accepts the named examples', 'rejects source files, including JS/TS source files', per-extension test/spec cases, JS_TS_EXTS contents, SOURCE_EXT via unitTestFilesInCommand; sharing in code at taskPlan.ts:102.
- M63zzza-AC2: taskGuardsTestFileExt.test.ts 'accepts a .test.tsx test_file that the unit test command runs' and 'rejects a .tsx source file as test_file, with a hint naming .test.tsx'.
- M63zzza-AC3: git diff b457c1fb 6a3cd744 changes no existing test file (new test file only); focused group 118 pass 0 fail (394 expect, 5 files); typecheck exit 0.

### Validation

- `cd server && bun test src/jobs/taskGuardsTestFileExt.test.ts src/jobs/taskGuards.test.ts src/jobs/taskPlan.test.ts src/jobs/taskFailFirst.test.ts src/jobs/allowList.test.ts && bun run typecheck` -> 118 pass 0 fail (394 expect() calls, 5 files) exit 0; tsc --noEmit exit 0 (.harness/evidence/M63zzza-T1-verifier.log).

### Review

- Cycle 1 (2026-11-09): PASS — reviewer tier Mid, model sonnet, reason REVIEW_FLOOR; diff b457c1fb..049395ee. AC1 PASS, AC2 PASS, AC3 PASS. Reviewer re-ran focused group 118 pass 0 fail (394 expect, 5 files), typecheck exit 0 (.harness/evidence/M63zzza-review.log); no existing test file changed. Findings 0/0/0. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 4 (FR137 step 4, job-model trial), run 2026-11-08T23-43-21-112Z-g6w57k, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- scripts/m51-branch-checks.sh carries a comment listing the old isTestFile patterns (.test.ts/.spec.ts only); comment now stale, outside this milestone's files; not changed.
- .harness/milestones.md is ~3860 lines, past the ~400-line archiving threshold; archiving settled milestones not done in this phase (unattended fix-loop milestone; minimal unrelated changes).
