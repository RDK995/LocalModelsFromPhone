TASK M63zzzzzzba-T2 — a screen feature's job plans and task context carry one fixed line saying the screen kit is set up, with its files and libraries

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one fixed line added at several request builders in jobs.ts (6654 lines); locating every plan/task request builder and proving it through captured requests is the work.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzba-rules.txt and follow it exactly.

Goal:
FR242 (3): "the job plans and task context carry a fixed line saying the screen kit is set up and which files and libraries it holds." The kit is laid on a screen feature's branch before its first job (M63zzzzzza: server/src/jobs/screenKitLay.ts layScreenKit, which writes `kenCodeKit: "typescript-screen"` (SCREEN_KIT_MARKER, screenKitLay.ts:20) into the project's package.json; readMarker at ~screenKitLay.ts:50-56).

Decision (taken by the orchestrator; implement it, do not re-decide): the line is present exactly when the job's worktree package.json carries `kenCodeKit === SCREEN_KIT_MARKER` — i.e. the kit really is set up in the tree the model will work on. A screen feature's jobs therefore carry it (the kit was laid before job 1); a non-screen feature on a non-kit project does not. Read the marker from the job's worktree at request-build time (a small exported helper, e.g. `hasScreenKit(dir): boolean` in screenKitLay.ts reusing readMarker; never throws — missing/invalid package.json → false).

The fixed line: one exported constant `SCREEN_KIT_CONTEXT_LINE` in server/src/jobs/screenKitLay.ts. Its text must name the kit's files and libraries, taken from kits/typescript-screen/ (verify against the actual kit: src/App.tsx (+ src/App.test.tsx), test/happydom.ts, bunfig.toml with the test preload, tsconfig.json with "DOM" in lib and jsx "react-jsx"; libraries react, react-dom, @testing-library/react, happy-dom). Suggested wording (adjust only if the kit differs): "The screen kit is set up in this project: src/App.tsx (with src/App.test.tsx), test/happydom.ts loaded by bunfig.toml as the test preload, and tsconfig.json with \"DOM\" in lib and jsx \"react-jsx\"; the libraries react, react-dom, @testing-library/react and happy-dom are installed." It is a server-written context line, the only new text; no existing prompt string or schema text changes.

Where to add it (server/src/jobs/jobs.ts) — push it as ONE extra part, only when hasScreenKit(worktree) is true, so non-kit requests are byte-identical to today:
- the job plan request: planTasks (starts :3036; parts array :3051-3063, joined :3075);
- the split request: splitTask (starts :3616; parts :3630, joined :3647);
- the task context: the worker turn requests (chatLogged "worker" at ~:3942 and ~:4505 — find the builder of `request` for those calls) and requestParts (:6120-6129, used by proposalRequest :6185, scenarioReviewRequest :6132, stepDefinitionReviewRequest :6067). If requestParts has no worktree in scope, pass what you need or add the line at its callers — your choice; keep it minimal and explain. Also add it to any red-test-writing task request builder if that is a separate builder from the worker turn (look for the red test / test-writing step request); list every builder you touched and every plan/task request builder you deliberately did not touch, with reasons.

Relevant Requirements:
FR242 (3), AC241. Milestone criterion M63zzzzzzba-AC2:
"Plans know: captured model requests show the fixed screen-kit line (files and libraries) in the job plan and task context of a screen feature's job, and not in a non-screen feature's (AC241, FR242 (3))."

Acceptance Criteria (tests you add):
- New route test file server/src/http/featureScreenKitPlanning.test.ts (this exact name; it is in the milestone's Validation), modelled on an existing feature-job route test that drives a feature job through planning and a task with startFakeOllama (candidates: server/src/http/featureJobs.test.ts:61, server/src/http/featureJobsFullRun.test.ts:100, server/src/http/featureScreenKitTsconfig.test.ts:45 — the last already lays the kit for a screen feature; fake-ollama records requests, scripts/fake-ollama.ts:71-101). Using captured /api/chat requests:
  (a) a TypeScript screen feature (e2e-front-end-screen request from .harness/e2e/test-features.json, read by id) whose kit is laid: the captured job plan request's user message contains SCREEN_KIT_CONTEXT_LINE, and the captured task request (the worker/task turn for its first task) contains it too;
  (b) a non-screen TypeScript feature (e2e-word-count request) on a project without the kit: neither its plan request nor its task request contains SCREEN_KIT_CONTEXT_LINE (nor the substring "screen kit is set up");
  (c) the line appears exactly once per request.
- Unit test for hasScreenKit in a new file server/src/jobs/screenKitContext.test.ts: true for a temp dir whose package.json has kenCodeKit "typescript-screen"; false for no package.json, invalid JSON, other marker. Also assert SCREEN_KIT_CONTEXT_LINE names each of: src/App.tsx, test/happydom.ts, bunfig.toml, DOM, react-jsx, react, react-dom, @testing-library/react, happy-dom; and that every file it names exists under kits/typescript-screen/ (read the kit dir in the test).
- Red first: write the tests, run them, see them fail, then implement. Record the red run's counts in your return.

Relevant Files:
- server/src/jobs/jobs.ts (planTasks :3036, splitTask :3616, worker turn ~:3942/:4505, requestParts :6120, proposalRequest :6185)
- server/src/jobs/screenKitLay.ts (marker :20, readMarker ~:50-56)
- kits/typescript-screen/ (read only; must stay byte-for-byte unchanged)
- server/src/http/featureScreenKitTsconfig.test.ts, featureJobs.test.ts (patterns only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/screenKitLay.ts
- server/src/http/featureScreenKitPlanning.test.ts (new)
- server/src/jobs/screenKitContext.test.ts (new)

Constraints:
- Follow existing patterns; short comments citing FR242 (3); no dependency.
- Requests for a project without the kit must be byte-identical to Baseline (non-screen behaviour, plan replay and gate corpus unchanged).
- Do not edit existing test files; do not weaken tests. If an existing test fails because of this change, STOP and return BLOCKED naming file:line and the old/new expect it would need.
- No existing prompt string or schema text changes; no new model call.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureScreenKitPlanning.test.ts src/jobs/screenKitContext.test.ts src/http/featureScreenKitTsconfig.test.ts src/http/featureScreenKit.test.ts src/jobs/screenKitLay.test.ts src/http/featureJobs.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts src/http/featurePlan.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (the exact line text; every builder touched and not touched, with reasons; red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
