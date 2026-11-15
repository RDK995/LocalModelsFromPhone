TASK M63zzzzzx-T2  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: two wiring points in jobs.ts (setup before red gate, before a task's first worker turn) with server commits, plus new route tests)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzx-rules.txt (session rules; follow exactly).

Context: T1 (commit 4ba1f9fe) added `export function setTsconfigDom(worktree: string): ReactTsconfigResult` in server/src/jobs/reactTsconfig.ts
(adds "DOM" to compilerOptions.lib when lib is an all-string list without dom; returns set / unchanged / not_set{reason}). Use it; do not change it.

Goal: FR240 (1) (a) and (b) in server/src/jobs/jobs.ts.
(a) In writeAndProveMenuChecks, right after the interaction-deps block (the `if (language === "typescript" && usesInteractionSteps(featureText)) {...}`
    block ending ~2603, which pushes `interaction_deps_added`) and before the red gate work that follows: when language === "typescript" and
    usesInteractionSteps(featureText), call setTsconfigDom(worktree). This must run whether or not the deps were already listed (i.e. not only
    when the install ran).
    - "set": push event { kind: "tsconfig_dom_added", detail: `Added "DOM" to tsconfig.json lib (the checks open, type or click in a simulated page)` },
      save the job, and remember it so tsconfig.json is added to the "ken-code: checks frozen" commit paths at ~2663 (beside package.json and
      bun.lock; only when it was set, and only if the file exists).
    - "not_set": push { kind: "tsconfig_not_set", detail: `tsconfig.json was not given "DOM" for the browser checks: <reason>` }, save, go on.
    - "unchanged": record nothing.
    The event order must stay check_menu_written < interaction_deps_added < (tsconfig_dom_added) < red_gate.
(b) Before the first worker turn of a plan task (climbLadder ~3136; the worker turn is `this.workTask(...)` at ~3152 after `ladder.attempts += 1`
    at ~3150 — run this only on that task's first attempt, i.e. when the task has had no earlier attempt, including after a resume where
    attempts are already > 0 it must NOT run again), in a TypeScript project, when the task's `files` list a path ending ".html" and no path ending
    ".tsx" (a .tsx task keeps addTsconfigForTsx's rule): call setTsconfigDom(worktree).
    - "set": push { kind: "tsconfig_dom_added", detail: `task <n>: added "DOM" to tsconfig.json lib (the task writes <the .html file>)` }, save,
      and commit tsconfig.json as its own server commit with message "ken-code: tsconfig DOM" via this.commitUnlessStopped(job.id, worktree,
      ["tsconfig.json"], "ken-code: tsconfig DOM") so the task's own commit later holds only its files. If the commit throws, handle it the way
      neighbouring code handles a failed server commit (read it; do not invent a new stop path if a nearby pattern exists).
    - "not_set": push { kind: "tsconfig_not_set", detail: `task <n>: tsconfig.json was not given "DOM": <reason>` }, save, go on.
    - "unchanged": record nothing (so a second .html task after a set is a no-op).
    - The stored plan task's `files` are NOT changed.
Where the language is known in climbLadder, use what the surrounding code uses (read how workTask/checkTask find the project language).
Put the small decision helpers (e.g. `htmlOnlyTask(files: string[]): boolean`) where they are unit-testable if natural (e.g. reactTsconfig.ts
is allowed), but keep the behaviour above.

Red -> Green -> Refactor: write the new route test first, see it fail, then implement.

Relevant Requirements: FR240 (1), (3); AC239. Milestone criterion M63zzzzzx-AC2.

Acceptance Criteria (new test file server/src/http/jobsTsconfigDom.test.ts; copy the harness of src/http/jobsInteractionDeps.test.ts for (1)-(3) and
src/http/jobsPlanJobWideChecks.test.ts / jobsPlanPlaceholderTsconfig.test.ts for the plan-task case; the TypeScript starter kit's tsconfig.json
(kits/typescript/tsconfig.json) has "lib": ["ES2022"]):
 (1) a TypeScript job (.ts + .html task files) whose feature checks click in a page: after setup, tsconfig.json lib contains "DOM"; one
     tsconfig_dom_added event, after interaction_deps_added and before red_gate; `git show --name-only` of the "ken-code: checks frozen" commit lists
     tsconfig.json.
 (2) a job with no interaction steps whose accepted plan has a task listing src/index.html and src/index.ts (no .tsx): before that task's first
     worker turn there is a commit "ken-code: tsconfig DOM" holding only tsconfig.json, a tsconfig_dom_added event naming the task, tsconfig.json
     has "DOM" when the first worker turn runs (assert from inside the fake worker turn or from git order), the task's own commit does not list
     tsconfig.json, and the stored plan task's files are exactly as planned.
 (3) a job with no browser signal (no interaction steps, no .html task): tsconfig.json unchanged, no tsconfig_dom_added / tsconfig_not_set event.
 (4) the (1) job with a tsconfig.json containing a // comment: tsconfig_not_set event with the reason, tsconfig.json bytes unchanged, the job goes on
     (reaches planning / running like the others).
- R1, R2, U1, GR, TC pass; the new file passes. No existing test file edited; existing expect lines unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (writeAndProveMenuChecks ~2543-2670; climbLadder ~3136-3175; commitUnlessStopped ~1514; setUpAfterInstall ~4636 for event style)
- server/src/jobs/reactTsconfig.ts (setTsconfigDom)
- server/src/jobs/interactionDeps.ts (usesInteractionSteps)
- server/src/jobs/taskPlan.ts (PlannedTask.files ~13)
- server/src/http/jobsInteractionDeps.test.ts, jobsPlanJobWideChecks.test.ts, jobsPlanPlaceholderTsconfig.test.ts, jobsReactTsconfig.test.ts, jobsGuards.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/reactTsconfig.ts (only to add small exported helpers; setTsconfigDom/setTsconfigForReact behaviour unchanged)
- server/src/http/jobsTsconfigDom.test.ts (new)
- server/src/jobs/tsconfigDom.test.ts (only to add unit tests for a helper you add)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No prompt/schema change.
- Do not implement the FR240 (2) typecheck safety net (task T3 does it).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsTsconfigDom.test.ts
then R1, U1 (plus src/jobs/tsconfigDom.test.ts), GR, TC from the rules file, each its own foreground call.

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
