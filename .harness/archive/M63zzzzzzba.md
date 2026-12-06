## M63zzzzzzba — For a screen feature the framework question is dropped by a fixed rule and recorded as "React (screen kit)", and job plans and task context say the screen kit is set up

Status: DONE

### Outcome

Split 2026-11-16 at pick-up by the orchestrator from M63zzzzzzb (5 criteria) into M63zzzzzzba (original AC1-AC2) and M63zzzzzzbb (original AC3-AC5), criteria unchanged in wording, on operational-complexity signals SUBSYSTEMS_GT_3 (feature question round in featureQuestions.ts/featureRoutes.ts; job plan prompts in featurePlan.ts; worker task context in jobs.ts; package requests in jobs.ts/packageInstall.ts/importedPackages.ts; mid-job set-up paths in reactTsconfig.ts, domTestPreload.ts and the FR240 sites in jobs.ts) and MULTIPLE_OUTCOMES (planning knows the kit, demonstrable on its own by question-round and captured-request route tests; a kit project is left alone by package questions and set-up paths, demonstrable on its own by job route tests); PRODUCTION_FILES_GT_8 borderline (about 9-10 files). Third part of FR242 (AC241); FR242 first split at M63zzzzzz (signals recorded there). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). FR242 (3): when needsScreen(request) (M63zzzzzza) is true, the feature question round (server/src/jobs/featureQuestions.ts) drops, by a fixed rule in code applied to the model's parsed reply, any question asking which framework or library to build the screen with (fixed word list over the question and its options, e.g. framework, library, React, Vue, Angular, plain TypeScript/HTML/DOM); the owner never sees it; the feature records the answer "React (screen kit)" with the other answers so later planning sees it. This is not a prompt change: every prompt and schema text is unchanged. The job plans and the task context of a screen feature's jobs carry one fixed line saying the screen kit is set up and which files and libraries it holds (from the kit: src/App.tsx, test/happydom.ts, bunfig.toml, tsconfig DOM/react-jsx; react, react-dom, @testing-library/react, happy-dom), as FR242 (3) requires; it is a fixed server-written context line, not a prompt tweak. Planned tasks: T1 framework-question drop + recorded answer + route tests (Mid); T2 fixed kit line in job plans and task context + captured-request tests (Mid); T3 AC checks and focused groups (Cheap). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: none (traces only). Traces to: FR242, AC241, FR162, FR240, FR150, FR70, FR205. Depends on: M63zzzzzza.

### Architecture

C16, C4

### As-Built

.harness/as-built/M63zzzzzzba.md — RECORDED (claim mismatches: 1 — C4 claimed but the diff has no C4 production file, only two new test files under server/src/http/; components C4, C16)

### Acceptance Criteria

- [x] **M63zzzzzzba-AC1**: Question round: a route test whose stub model reply for a screen feature holds a framework question and one other question shows the owner only the other question and the feature recording "React (screen kit)" as the framework answer; a non-screen feature's framework question is still shown; git diff from Baseline changes no prompt or schema text (AC241, FR242 (3)).
- [x] **M63zzzzzzba-AC2**: Plans know: captured model requests show the fixed screen-kit line (files and libraries) in the job plan and task context of a screen feature's job, and not in a non-screen feature's (AC241, FR242 (3)).

### Baseline

73f4776e72f79736064f90b93277c7398874ce6c on m63zzzzzzba-screen-kit-planning-knows

### Evidence

- Tasks (2026-11-16; packets .harness/tasks/M63zzzzzzba-*.md, rules _M63zzzzzzba-rules.txt):
- T1 — framework question drop + recorded answer: Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3 PASS; commit cc98dfa1. Evidence .harness/evidence/M63zzzzzzba-T1-verifier.log.
- T1b — commentary skips server_answer entry: Cheap/haiku (BOUNDED_LOW_RISK), attempt 1 PASS (first verifier never collected, orchestrator INTERRUPTED; fresh verifier 4 pass 0 fail, typecheck 0); commit 9fb50755. Evidence .harness/evidence/M63zzzzzzba-T1b-verifier-rerun.log.
- T2 — fixed screen-kit context line: Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3 PASS (verifier 25/0, 184/0, typecheck 0, kits/ unchanged); commit 0a55514e. Evidence .harness/evidence/M63zzzzzzba-T2-verifier.log.
- M63zzzzzzba-AC1: T1 cc98dfa1: server/src/jobs/screenKit.ts fixed framework word rule + featureQuestions.ts drop for needsScreen features, answer recorded as server_answer entry "React (screen kit)"; server/src/http/featureScreenKitQuestions.test.ts route tests (screen feature shows only the other question and records the answer; non-screen framework question still shown) — .harness/evidence/M63zzzzzzba-T1-verifier.log
- M63zzzzzzba-AC1: T1b 9fb50755: featureCommentary.ts skips server_answer entries so the owner's commentary never shows the framework question or answer; featureCommentaryScreenKit.test.ts — .harness/evidence/M63zzzzzzba-T1b-verifier-rerun.log
- M63zzzzzzba-AC1: Prompt/schema check for review: T2 verifier read the jobs.ts diff: four existing worker/refactor template lines gain an appended ${screenKitNote} suffix that is "" without the kit; no existing prompt text removed or reworded; no schema change — reviewer to confirm over git diff Baseline
- M63zzzzzzba-AC2: T2 0a55514e: SCREEN_KIT_CONTEXT_LINE + hasScreenKit(dir) in server/src/jobs/screenKitLay.ts; jobs.ts planTasks, splitTask, worker turn (red/green/single) and refactorTask append it only when hasScreenKit(worktree); server/src/http/featureScreenKitPlanning.test.ts: screen feature's plan and worker requests each carry the line exactly once, e2e-word-count on a non-kit project carries neither the line nor "screen kit is set up"; screenKitContext.test.ts: marker true/false cases, line names every kit file and library, named files exist under kits/typescript-screen/ — .harness/evidence/M63zzzzzzba-T2-verifier.log

### Validation

- `cd server && bun test src/http/featureScreenKitQuestions.test.ts src/jobs/screenKitQuestions.test.ts src/jobs/featureCommentaryScreenKit.test.ts src/http/featureCommentaryRoute.test.ts src/http/featureScreenKitPlanning.test.ts src/jobs/screenKitContext.test.ts`
- `cd server && bun test src/http/featureQuestions.test.ts src/http/featureQuestionRounds.test.ts src/jobs/featureQuestions.test.ts src/jobs/featureQuestionRounds.test.ts src/http/featurePlan.test.ts src/jobs/screenKit.test.ts`
- `cd server && bun test src/http/featureScreenKitTsconfig.test.ts src/http/featureScreenKit.test.ts src/jobs/screenKitLay.test.ts src/http/featureJobs.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (reason MID_ROUTED_TASK: T1, T2 Mid; T1b Cheap), diff 73f4776e..223ad2fc, scope SUBSTANTIVE; AC1 PASS, AC2 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; no report file.

### Review Cycles

0

### Follow-ups

- Split 2026-11-16 at pick-up from M63zzzzzzb (see Outcome); original planning note: Planned 2026-11-16 from FR242 (requirements commit b28620aa); last of three FR242 milestones, owns FR242. 5 criteria; no new signals.
- Interpretation (recorded): the fixed kit line in job plans and task context is required wording from FR242 (3) written by server code, not a prompt tweak; the model prompt templates and schemas are otherwise unchanged.
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
- Original M63zzzzzzb-AC1/AC2 are this part's AC1/AC2, wording unchanged.
- Planned T3 (AC checks, Cheap) not run: its checks (Validation groups, prompt/schema diff from Baseline) are exactly what the milestone review runs; the review's evidence table is the AC record.
- T2 decision (orchestrator, 2026-11-16): requestParts (scenario proposal, scenario review, step-definition review) and disputeReviewRequest do not carry the kit line — they are the scenario/review phase, not a job plan or task context (AC2); refactorTask does carry it (task context). Reviewer may judge.
- SCREEN_KIT_CONTEXT_LINE says happy-dom is installed; kits/typescript-screen/package.json lists @happy-dom/global-registrator (happy-dom only transitively). Wording matches FR242 (3); left as is.
- featureScreenKitPlanning.test.ts runs a real bun install of the screen kit (registry or bun cache, about 12-20 s).
- Phase 2026-11-16: first orchestrator INTERRUPTED waiting on the T1b verifier; resumed, T1b re-verified by a fresh verifier before acceptance.
