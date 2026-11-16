TASK M63zzzzzza-T3 — lay the screen kit once, after plan approval and before a screen feature's first job

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring two finished, tested functions into one route step, plus route tests; the risk is existing route tests, which the Tests below run.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly.

Already built (committed, do not change their behaviour; read them):
- server/src/jobs/screenKit.ts — needsScreen(request, jobs?) (T1)
- server/src/jobs/screenKitLay.ts — layScreenKit({ projectFolder, branch, kitDir?, install? }) -> present | set {commit, files, kept} | failed {reason, kept}; SCREEN_KIT_COMMIT_MESSAGE; works on the branch through a temp worktree, never the project's own checkout (T2)
- server/fixtures/greeting-kits/typescript-screen/ — fixture layer used when KEN_CODE_KITS_DIR points at server/fixtures/greeting-kits

Goal:
In server/src/http/featureRoutes.ts `branchAndFirstJob` (~line 207), after the feature branch is made and BEFORE the first job is made on either path (the background rewrite path `makeRewrittenJob` and the direct `startFeatureJob` path), and only when `options.featureJobs` is on (a first job is about to start) and `feature.language === "typescript"`, and `needsScreen(feature.description, feature.plan.jobs)` is true: await layScreenKit({ projectFolder: folder, branch: made.branch, install: options.screenKitInstall }) and record the outcome as feature events. Python projects and non-screen features: nothing (no call, no event). Called once per feature (it is in the approval hand-off only; re-plans, try-again and skip paths do not call it).

Feature events (new optional field on the Feature record in server/src/jobs/featureStore.ts, e.g. `events?: { at: string; kind: "screen_kit_set" | "screen_kit_present" | "screen_kit_file_kept" | "screen_kit_failed"; detail: string; commit?: string; files?: string[] }[]`, appended via store.update, plain-words detail):
- set → screen_kit_set with commit and files; plus one screen_kit_file_kept per kept path (detail names the file, says it was kept as it is and not overwritten).
- present → screen_kit_present.
- failed → screen_kit_failed with the plain reason, plus file_kept events for kept paths; the feature is STOPPED (state "stopped", stopped_at set, and the plain reason stored, e.g. a new optional `stopped_reason` string on Feature), the response is the existing `fail(...)` helper with code "screen_kit_failed", the reason and 409, and NO job is made.
- A new optional routes option `screenKitInstall?: (dir: string) => Promise<{ ok: true } | { ok: false; detail: string }>` on the feature routes options (find the options type of the function that defines branchAndFirstJob), passed through to layScreenKit (absent → layScreenKit's default real `bun install`). If the options object is built by a server wiring file, thread it only if needed for typing; the real server passes nothing.

Relevant Requirements:
FR242 (2), FR242 (5), AC241, FR104. Milestone criteria M63zzzzzza-AC2 and AC3 (route level), AC4.

Acceptance Criteria — a new route test server/src/http/featureScreenKit.test.ts (feature HTTP routes with a stub model and featureJobs on, built the way an existing approval route test does it, e.g. server/src/http/featureJobsApprove.test.ts / featureJobs.test.ts; KEN_CODE_KITS_DIR pointed at server/fixtures/greeting-kits):
- fresh project (made through the projects create route or createProject with the fixture kits) + feature request naming a screen (use the e2e-front-end-screen request text) → after plan approval: `git log base_commit..branch` on the feature branch, taken before job 1 runs any turn, shows exactly one commit "Screen kit set up by the server" holding the kit files, package.json (kit packages + "kenCodeKit" marker added, project's own entries kept), tsconfig.json (DOM in lib, jsx react-jsx, other options kept) and the lockfile; the feature's events include screen_kit_set naming that commit; job 1 is made on the branch (its base includes the kit commit). Use the real default installer in at least this test (downloads from the normal registry are allowed).
- existing project with its own commits (a git repo with a TypeScript package.json/tsconfig and a few owner commits, registered as a project) → same single commit, owner's commits still in history, project folder checkout/HEAD/working tree unchanged.
- second screen feature on the same project after the first feature's branch is fast-forwarded into the project's checked-out branch (as the owner would after finishing it): no new commit on the second branch (tip == base_commit at approval), event screen_kit_present, injected installer NOT called.
- project with its own src/App.tsx → that file byte-for-byte unchanged on the branch, event screen_kit_file_kept naming src/App.tsx.
- failing install (injected installer returns { ok: false }) → response 409 code screen_kit_failed with a plain reason, feature state "stopped" with the reason stored, event screen_kit_failed, no job made (feature.jobs empty / createJob not called), branch tip == base_commit.
- non-screen feature (the e2e-word-count request "A small word-count tool with no screen: ...", read from .harness/e2e/test-features.json) on a TypeScript project → no kit commit (tip == base_commit), no screen_kit_* event, installer not called.
- Python project with a screen request → no call, no event.
- Red first.

Existing tests: with featureJobs on, existing route tests whose TypeScript feature requests or planned jobs happen to name a UI word will now get the lay-on. Find them: grep server/src/http/*.test.ts and server/src/jobs/*.test.ts for featureJobs: true (or the option that enables it) and run every such file, in foreground groups of at most 8 files, plus the Tests below. If any existing expect line now fails because of the lay-on, do NOT edit the test: STOP and return BLOCKED naming each file:line, the old expect and why it fails. List every extra file you ran with its pass/fail counts.

Relevant Files:
- server/src/http/featureRoutes.ts (branchAndFirstJob ~207-238; approve route ~413-466; fail helper; options)
- server/src/jobs/featureStore.ts (Feature type ~60-140, store.update)
- server/src/jobs/featureJobs.ts (startFeatureJob ~105)
- server/src/jobs/worktree.ts (createFeatureBranch ~50)
- server/src/jobs/screenKit.ts, server/src/jobs/screenKitLay.ts (+ their tests for usage)
- server/src/http/featureJobsApprove.test.ts, server/src/http/featureJobs.test.ts (route-test setup to copy)
- .harness/e2e/test-features.json

Files Allowed To Change:
- server/src/http/featureRoutes.ts
- server/src/jobs/featureStore.ts (new optional fields only)
- server/src/http/featureScreenKit.test.ts (new)
- a server wiring/options type file ONLY if needed to type the new optional option (name it in your return)
- shared API type file (server/../shared) ONLY if the Feature type lives there and the new optional fields must be added; name it

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No prompt text, no model reply schema change, no new model call.
- Do not introduce dependencies.
- Do not weaken tests; do not edit existing test files.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureScreenKit.test.ts src/jobs/screenKit.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayer.test.ts src/jobs/greetingKitsFixture.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureJobs.test.ts src/http/featureJobsFullRun.test.ts src/http/featureJobsApprove.test.ts src/jobs/featureHandoff.test.ts src/http/projectsCreate.test.ts src/http/projectsCreatePython.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts, including every extra existing file you ran)
- Test result
- Unresolved issues
