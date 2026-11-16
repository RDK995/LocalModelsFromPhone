## M63zzzzzx — A plain TypeScript browser job gets "DOM" in its tsconfig.json lib from the server, up front for page-checking or .html jobs and as a safety net when the typecheck fails for missing DOM names

Status: DONE

### Outcome

FR240 (AC239). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-15T19-21-56-320Z-7hzfx9, diagnosis `.harness/evidence/e2e/2026-11-15T19-21-56-320Z-7hzfx9/diagnosis.md`, both parts of its proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 2 "Implement submit logic" (eb66e694), task 1 "Create src/index.ts with submit button wiring logic" (files src/index.ts, src/index.html, package.json). Unit test and lint passed; every green finish failed `bun run typecheck` (`tsc --noEmit`) with TS2584 "Cannot find name 'document' ... include 'dom'" and TS2304 for HTMLButtonElement / HTMLDivElement, because the starter kit tsconfig.json (kits/typescript/tsconfig.json) has `"lib": ["ES2022"]`. The model tried eight tsconfig.json edits (all invalid, outside the task files) and type packages that do not exist or do not help; the ladder used all 5 attempts. addTsconfigForTsx (server/src/jobs/taskPlanPlaceholder.ts ~47, called from planAccept.ts ~254) only looks at .tsx tasks; setTsconfigForReact (server/src/jobs/reactTsconfig.ts, called from jobs.ts ~4641) only runs after a react-dom install; the job had logged interaction_deps_added (jobs.ts ~2581-2603). Fix (FR240 (1)) DOM up front: split the lib part of setTsconfigForReact into an exported setTsconfigDom(worktree) in reactTsconfig.ts (adds "DOM" to compilerOptions.lib when lib is a list of strings without dom, case-insensitive; same plain-JSON handling and set / unchanged / not_set results; setTsconfigForReact keeps its results). (a) jobs.ts, right after the interaction-deps block and before the red gate: TypeScript project and usesInteractionSteps(featureText) -> setTsconfigDom; "set" records event `tsconfig_dom_added` (plain detail) and tsconfig.json joins the "ken-code: checks frozen" commit paths (~2663) beside package.json and bun.lock. (b) Before the first worker turn of the first plan task listing a .html file and no .tsx file: setTsconfigDom; "set" records `tsconfig_dom_added` naming the task and commits tsconfig.json as its own server commit "ken-code: tsconfig DOM" (commitUnlessStopped), so the task commit holds only its files. The stored plan task files are not changed. "not_set" records `tsconfig_not_set` with the reason and the job goes on; "unchanged" records nothing. Fix (FR240 (2)) safety net: in the green finish checks, when the typecheck check fails and its output has a TS2584 line naming 'dom' or a TS2304 line for document, window or an HTML...Element name, and setTsconfigDom returns "set": record `tsconfig_dom_added` (task, typecheck asked for DOM), commit as in (1)(b), rerun the task checks before the finish is judged, no ladder attempt used; once per task; a second time keeps today's ladder; "unchanged"/"not_set" keeps today's handling. Fix (FR240 (3)) tests: unit tests for setTsconfigDom (set, dom already present any case, lib absent, non-string entries, comments -> not_set); route tests in the TypeScript starter kit: a .ts + .html job whose checks click in a page gets DOM before red_gate with the event and tsconfig.json in the frozen commit; a .html plan task with no interaction steps gets the server commit before its first turn; no browser signal leaves tsconfig.json alone; a commented tsconfig gives tsconfig_not_set; a green TS2584 'dom' failure triggers the safety net once and the rerun passes. This run's plan-replay fixtures (server/fixtures/plan-replies/replies/2026-11-15T19-21-56-320Z-7hzfx9__e5d423bb__plan-1/split-1/split-2, __eb66e694__plan-1/split-1) and red-test fixtures (server/fixtures/red-tests/tests/2026-11-15T19-21-56-320Z-7hzfx9__e5d423bb__t0-a1, t0-a1-2, __eb66e694__t0-a1, t0-a4) committed at planning. Existing test assertions: none to change. Checked at planning: jobsPlanJobWideChecks.test.ts ~134 asserts an .html task's stored files exactly, so the plan is not changed and the server commits tsconfig.json itself; jobsInteractionDeps.test.ts checks the frozen commit names with toContain and event order check_menu_written < interaction_deps_added < red_gate (the new event sits between interaction_deps_added and red_gate); jobsReactTsconfig.test.ts react-dom jobs have no .html-only task and no interaction step, so its lib ["ES2022","DOM"] and set list stay; jobsGuards.test.ts exact frozen-commit list is a greeting job with no browser signal; taskPlanPlaceholder.test.ts and addTsconfigForTsx are unchanged. Any existing expect line changing is a stop for the owner. Planned tasks: T1 setTsconfigDom split + unit tests (Cheap); T2 FR240 (1)(a)+(b) wiring in jobs.ts + route tests (Mid); T3 FR240 (2) safety net in the green finish + route test (Mid); T4 AC checks and focused groups (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started by the build. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR240. Traces to: FR240, AC239, FR162, FR166, FR173, FR137, FR150. Depends on: M63zzzzzw.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzx.md — RECORDED; no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzx-AC1**: setTsconfigDom: adds "DOM" to a string lib list without dom and writes plain JSON keeping indentation; dom in any case, lib absent or a non-string entry -> unchanged; missing, commented or non-object file -> not_set with a reason; setTsconfigForReact results unchanged (AC239, FR240 (1), (3)).
- [x] **M63zzzzzx-AC2**: Up front: through the route, a .ts + .html job in the TypeScript starter kit whose checks click in a page gets "DOM" in tsconfig.json lib before red_gate with tsconfig_dom_added, and tsconfig.json is in the frozen-checks commit; a plan task listing .html with no interaction steps gets it before its first worker turn as a "ken-code: tsconfig DOM" commit and the stored plan files are unchanged; a job with no browser signal leaves tsconfig.json alone; a commented tsconfig gives tsconfig_not_set and the job goes on (AC239, FR240 (1), (3)).
- [x] **M63zzzzzx-AC3**: Safety net: through the route, a green finish whose typecheck fails with a TS2584 line naming 'dom' while lib lacks DOM gets DOM set, tsconfig_dom_added, a server commit and a rerun of the checks with no ladder attempt used, and the rerun passes; a second such failure in the same task keeps today's ladder (AC239, FR240 (2), (3)).
- [x] **M63zzzzzx-AC4**: Git diff of existing test files from Baseline changes no expect line; no prompt or schema changed; server typecheck and the focused test groups pass with counts recorded (AC239).

### Baseline

d6b6c8ec1dd6b08adc545b76b155d24b71d3023a on m63zzzzzx-tsconfig-dom (tree carried others' modified .harness/evidence/e2e/driver/* and untracked files, ownership unclear, left alone and not committed)

### Evidence

```
T1  — setTsconfigDom split + unit tests      Cheap, attempt 1, PASS (verifier PASS)                    4ba1f9fe
T2  — FR240 (1)(a)+(b) wiring + route tests  Mid, attempt 3, PASS (verifier PASS, two vacuous sub-asserts) fb7f5640
                                             routed Mid: ORDINARY_IMPLEMENTATION
T2b — tighten jobsTsconfigDom.test.ts        Cheap, attempt 1, INTERRUPTED at turn limit after tests passed;
                                             judged from repo by verifier: PASS                       5f7ca15b
T3  — FR240 (2) green safety net + route test Mid, attempt 3, PASS (verifier PASS)                     bbcdcb14
                                             routed Mid: ORDINARY_IMPLEMENTATION
T4  — AC4 checks                             Cheap, check-only, run by verifier: PASS
```

- M63zzzzzx-AC1: server/src/jobs/tsconfigDom.test.ts; reactTsconfig.test.ts unchanged (10 pass). `.harness/evidence/M63zzzzzx-T1-verifier.log`
- M63zzzzzx-AC2: server/src/http/jobsTsconfigDom.test.ts 5 pass. `.harness/evidence/M63zzzzzx-T2-verifier.log`, `.harness/evidence/M63zzzzzx-T2b-verifier.log`
- M63zzzzzx-AC3: server/src/http/jobsTsconfigDomSafetyNet.test.ts 4 pass (stub typecheck script). `.harness/evidence/M63zzzzzx-T3-verifier.log`
- M63zzzzzx-AC4: no existing expect line changed; no prompt/schema change; groups 56/28/27/9/16 pass, typecheck exit 0. `.harness/evidence/M63zzzzzx-T4-validation.log`

### Validation

- `cd server && bun test src/jobs/reactTsconfig.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/interactionDeps.test.ts src/jobs/tsconfigDom.test.ts`
- `cd server && bun test src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts src/http/jobsPlanJobWideChecks.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsGuards.test.ts`
- `cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsRedBareName.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsJestDomTypes.test.ts`
- `cd server && bun test src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (reason MID_ROUTED_TASK_IN_DIFF: T2, T3 routed sonnet), diff d6b6c8ec..c44110c5, all AC1-AC4 PASS, findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; evidence .harness/evidence/M63zzzzzx-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-15 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-15T19-21-56-320Z-7hzfx9, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both parts of the diagnosis's fix (DOM up front, safety net), with the regression tests and this run's fixtures, as one milestone. 4 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the diagnosis's "adds tsconfig.json to the files of the first task" is met by the server committing tsconfig.json itself (with the frozen checks, or as its own commit before the first .html task), because jobsPlanJobWideChecks asserts an .html task's stored files exactly; .tsx tasks keep addTsconfigForTsx's rule (widening it to .html would change that assertion); the safety net runs once per task.
- Fixtures: only this run's plan-replay and red-test fixtures (2026-11-15T19-21-56-320Z-7hzfx9__*) committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear), as at M63zzzzzw planning.
- Archived M63zzzzzu and M63zzzzzv at the start of this phase (milestones.md 4712 -> 4610 lines; archive files 61+62 lines incl. their stubs reconciled). The file stays far above 400 lines because 341 milestone stubs keep their Outcome text, and DEFERRED milestones were not archived (not clearly settled by a recorded human close-out).
- T3 commit-failure path: if the "ken-code: tsconfig DOM" commit fails in the green safety net, checkTaskWithDomNet returns a failed check (ladder continues) instead of stuck() like T2s block; tsconfig.json then stays modified and a later guard run may undo it. Untested.
- T2 (1)(b) guard reads the in-memory ladder.attempts; after a resume (ctx.ladders new Map) or returnTestToRed it can run again: a no-op when DOM is set, but a repeated tsconfig_not_set event is possible. Untested.
- The (1)(a) path where the interaction deps were already listed (install skipped) is handled in code but has no route test.
- jobsTsconfigDomSafetyNet.test.ts uses a stub typecheck script that prints tsc-worded TS2584 lines, not real tsc; T3 implementation was written before its test (worker admission).
- Refactor-path checkTask (~jobs.ts 4570) has no DOM safety net (refactor is not a green finish).
