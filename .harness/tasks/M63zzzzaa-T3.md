TASK M63zzzzaa-T3 — red-stage and worker sites use projectPath; Run 48's red tests are no longer turned down for src/main.tsx

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation across five modules behind the settled projectPath interface (T1/T2); the oracle is new unit tests, the existing red-stage/guard tests and the red replay.

Goal:
Replace the remaining ad-hoc path tidies and exact path comparisons on the red-stage and worker side with server/src/jobs/projectPath.ts (projectPath / samePath / canonicalFiles / pathKey — committed; read it; do not change existing behaviour, you may only ADD exports), so a task file stored or written as `/src/main.tsx`, `./src/main.tsx` or `src/main.tsx` is one file everywhere. Every other red check's behaviour is unchanged.

Relevant Requirements:
FR196 (2), (4), (7) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR196]"; read the whole bullet). Criteria M63zzzza-AC2 (red/worker part) and M63zzzza-AC4 in .harness/milestones.md (search "M63zzzza-AC2").

Context from earlier tasks (committed): T1 added projectPath.ts; T2 made every plan-side site use it, added `pathKey(raw, opts?)` (canonical path when ok, raw otherwise), and made acceptPlanReply store task files/test_file canonical. Jobs stored BEFORE this change can still hold `./x` or `/x` spellings, so every comparison here must tidy BOTH sides.

Sites:
- server/src/jobs/redTestShape.ts: `withoutDotSlash` (:30) and `resolveSpecifier` (:42) and their uses in taskCodeFiles, testUsesTaskFiles, importCandidate, literalCandidate, outOfTaskPaths, splitOutOfTaskPaths, outOfTaskReason, outOfTaskDecision. Task-file and test-file comparisons use pathKey (so a task file `/src/main.tsx` matches `src/main.tsx`). resolveSpecifier uses projectPath with `{ base: dirname(testFile), fromBase: "dotted" }`; where today a climbing-out result is detected by isInProject (`../` prefix / "." / ""), a projectPath not-ok result (climbs_out / empty) must lead to exactly the same outcome as today (not a candidate). Keep: a literal starting with "/" is not a literal candidate (literalCandidate's `literal.startsWith("/")` early return stays); the FR182/FR185/FR191/FR195 rules stay; the rejection text in outOfTaskReason lists taskFiles as given (do not reformat the text).
- server/src/jobs/redPaths.ts:99-132 (FR189 climb-out correction): detect "points above the project root" via projectPath's `climbs_out` instead of the hand check `target !== ".." && !target.startsWith("../")`; keep the leftOver computation, the edit/correction logic and the reason text exactly; `input.taskFiles?.includes(leftOver)` compares by pathKey.
- server/src/jobs/jobs.ts:3959 and :3964 (checkRed's file-owner map): use pathKey for `own` and the owner keys. jobs.ts:4125 (manifestTextBefore): compare `pathKey(editPath.trim())` to the manifest.
- server/src/jobs/workerTurn.ts:132 (applyEdit edit allow-list): allowed when some task file samePath-equals edit.path (an edit to `./src/a.ts` is allowed for a task listing `src/a.ts`, and vice versa, and `/src/a.ts` stored in an old job); resolveInside stays first and stays the last word on where the file is written (it is not changed); key failedApplies and isWholeFileMode by the canonical path. The rejection text stays exactly as today.
- server/src/jobs/taskGuards.ts:96 (runGuard changed-files guard): `changed` paths (git output) compared to taskFiles by pathKey on both sides; violation text unchanged.
- Re-grep server/src non-test files for any other leading-"./" strip or exact `taskFiles.includes(` / `task.files.includes(` on task/plan/test paths (`grep -rn 'replace(/\^(\\.\\/)+/\|replace(/\^\\.\\//\|withoutDotSlash\|stripDotSlash\|files.includes(' server/src --include='*.ts' | grep -v '\.test\.ts'`), fix any that are task/plan/test path comparisons, and report the final grep output verbatim in Summary. Left alone by design: allowList.ts:84, checkMenu.ts:496/542, stepDefinitions.ts:81, stepReview.ts, workerActions.ts resolveInside.

Owner rule: NO existing test assertion may change in this task (the one owner-OK'd change was made in T2). If an existing expect line fails because of this task, do NOT edit it: return FAIL listing file:line, the assertion and why. Made-up model answers inside existing tests may be edited with assertions unchanged only if needed; list each.

Acceptance Criteria (write the new tests red first and run them to see them fail before changing code):
- New server/src/jobs/redTestShapeRootSlash.test.ts:
  (a) Run 48's decision: `outOfTaskDecision("vite.config.test.ts", ["src/main.tsx"], ["vite.config.ts", "index.html", "/src/main.tsx", "tsconfig.json"])` gives `reason: null` (and `dropped` contains "src/main.tsx");
  (b) outOfTaskPaths for test file vite.config.test.ts with task files including `/src/main.tsx`, over a source reading `./src/main.tsx` and one with the literal "src/main.tsx" (exists returning false for it), returns no src/main.tsx;
  (c) the three Run 48 red tests, server/fixtures/red-tests/tests/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1.json, -t1-a2.json, -t1-a3.json, run through redContentCheck (or whatever the red replay uses — read server/src/jobs/redReplay.ts and redReplay.test.ts to build the input the same way) are not turned down for src/main.tsx (assert no reason mentions "src/main.tsx" as outside the task);
  (d) a climbing-out import (`../outside.ts` from a root-level test) is still a non-candidate exactly as before, and a genuine out-of-task file (another task's `src/b.ts`) is still flagged with today's reason text.
- New server/src/jobs/workerTurnPathTidy.test.ts (temp worktree under os.tmpdir()):
  (e) applyEdit with taskFiles ["src/a.ts"] and an edit to "./src/a.ts" is allowed and writes <worktree>/src/a.ts; taskFiles ["/src/a.ts"] (old stored spelling) with an edit to "src/a.ts" is allowed; an edit to "src/b.ts" is still rejected with today's exact text;
  (f) runGuard with taskFiles ["./src/a.ts"] and a changed src/a.ts reports no "not one of this task's files" violation; a changed src/b.ts still does (use a real temp git repo the way taskGuards.test.ts does).
- Existing focused tests pass unchanged; the red replay prints good accepted >= 13 of 17 and fake turned down 4 of 4 (the before line was `red tests: good accepted 13 of 17, fake turned down 4 of 4, unlabelled accepted 20 of 34, 5 context incomplete`), and nothing wrong outside server/fixtures/red-tests/known-wrong.json (ids may only be REMOVED from known-wrong.json if they are now right; never added). The plan replay still prints accepted 40 of 103 or more.

Relevant Files:
- server/src/jobs/projectPath.ts, redTestShape.ts, redPaths.ts, redContent.ts, redReplay.ts, jobs.ts (checkRed ~3950, manifestTextBefore ~4120), workerTurn.ts (applyEdit ~126), taskGuards.ts (runGuard ~86), workerActions.ts (resolveInside, read only)
- tests: server/src/jobs/redTestShape.test.ts, redTestShapeDotSlash.test.ts, redTestShapeBareName.test.ts, redContent.test.ts, taskGuards.test.ts, workerActions.test.ts, redReplay.test.ts; find redPaths/applyEdit tests with `grep -l "redPaths\|applyEdit" src/**/*.test.ts`

Files Allowed To Change:
- server/src/jobs/redTestShape.ts, redPaths.ts, jobs.ts (only the three sites above), workerTurn.ts, taskGuards.ts
- server/src/jobs/projectPath.ts (ADD exports only)
- any other non-test server/src file the re-grep shows holds a task/plan/test path strip or exact comparison (list it and why)
- server/src/jobs/redTestShapeRootSlash.test.ts (new), server/src/jobs/workerTurnPathTidy.test.ts (new)
- server/fixtures/red-tests/known-wrong.json (only REMOVE ids now right), server/fixtures/plan-replies/accepted.json (only ADD ids)
- made-up model answers inside existing tests (assertions unchanged), each listed

Constraints:
- Prompts and schemas unchanged; resolveInside unchanged; the other red checks unchanged; no certain-only behaviour (that is M63zzzzb). No new dependencies.
- Never push, never switch branches, never commit, never git stash / reset --hard / checkout -- / restore / clean in the repository. No shell polling loops; run each test command once in the foreground, never in the background, at most ~8 test files per bun test run. Do not start any server; never touch ~/.phone-models or ~/.phone-models-test. Never copy tokens.

Tests (from server/, each in the foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShapeRootSlash.test.ts src/jobs/workerTurnPathTidy.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts src/jobs/taskGuards.test.ts src/jobs/workerActions.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/projectPath.test.ts src/jobs/planAcceptPathTidy.test.ts <plus every existing redPaths/applyEdit test file found by the grep above, up to 8 files per run> && bun run typecheck

Return:
- Summary (final re-grep output verbatim; replay score lines; any known-wrong/accepted edits; any made-up answer edits)
- Files changed
- Tests run
- Test result
- Unresolved issues
