# As Built — M63zzzzx

Baseline: 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c
Change source: git diff 679a56ea7abc3975666e792a1b1e98e0b0cb8e0c HEAD (11 files, excluding .harness/) plus git status --porcelain (43 untracked files outside .harness/, no tracked modifications outside .harness/)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (claimed; not in the ## Components list)"]
  NEW1["NEW-wire-shapes (unplanned)"]
  EXT1["EXT project folder git (external, not a component)"]
  C5["C5 — Model manager (context, test only)"]
  C6["C6 — Generation manager (context, test only)"]
  C7["C7 — Ollama client (context, test only)"]
  C4 -->|"runBaseChecks closure calls runFeatureChecks with afterJob 0 (featureRoutes.ts:16, :144)"| C16
  C4 -->|"passes runBaseChecks into FeatureQuestionDeps (featureRoutes.ts:170)"| C16
  C16 -->|"calls deps.runBaseChecks (featurePlan.ts:605)"| C4
  C4 -->|"spawnSync git symbolic-ref HEAD in project folder (featureRoutes.ts:141)"| EXT1
  C16 -->|"type import FeatureCheckRun (featureStore.ts:8, featureJobs.ts:7)"| NEW1
  C4 -->|"type import (featureRoutes.ts:22)"| NEW1
  C4 -.->|"test imports (featurePlanEmptyCheck.test.ts:10-11, featureJobAlreadyDone.test.ts:10-11)"| C5
  C4 -.->|"test imports (featurePlanEmptyCheck.test.ts:9)"| C6
  C4 -.->|"test imports (featurePlanEmptyCheck.test.ts:11)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (feature lifecycle) | server/src/jobs/featureJobs.ts (M); server/src/jobs/featurePlan.ts (M); server/src/jobs/featureQuestions.ts (M); server/src/jobs/featureStore.ts (M); server/src/jobs/alreadyDoneNeedsRed.test.ts (A); server/fixtures/already-done/7ffwv2-feature.json (A); server/fixtures/plan-replies/replies/*.json and server/fixtures/red-tests/tests/*.json (27 files, uncommitted, see Unmapped note) | Yes (the only claimed component) |
| C4 | Server HTTP layer | server/src/http/featureRoutes.ts (M); server/src/http/featureAlreadyDoneTryAgain.test.ts (M, additions only); server/src/http/featureJobAlreadyDone.test.ts (M, additions only); server/src/http/featurePlanEmptyCheck.test.ts (A) | No |
| NEW-wire-shapes | Shared wire contract (provisional) | shared/api.ts (M) | No |

Context only (not changed in this milestone, touched by test imports): C5 (server/src/models/), C6 (server/src/generations/), C7 (server/src/ollama/).

Note on C16: the agreed `## Components` list in `.harness/architecture.md` runs C1 to C15. C16 is defined in decision records (D-M36-1 "Jobs and projects, location `server/src/jobs/`", extended by D-M53-1, D-M54-1, D-M55-1, D-M57-1, D-M58-1). Files were attributed to C16 by that Location.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | New runBaseChecks closure calls runFeatureChecks with afterJob 0 | server/src/http/featureRoutes.ts:16 (import), :137-144 (closure, `return runFeatureChecks({ ..., afterJob: 0 })`) |
| C4 | C16 | runBaseChecks handed to the feature-question/plan deps object | server/src/http/featureRoutes.ts:165-170 (`runBaseChecks,` in the deps object); server/src/jobs/featureQuestions.ts (FeatureQuestionDeps gains `runBaseChecks?`) |
| C16 | C4 | Plan code calls the injected runBaseChecks (callback into C4 wiring) | server/src/jobs/featurePlan.ts:599-605 (`if (!deps.runBaseChecks) return { passing: [] }` ... `await deps.runBaseChecks(feature, plan)`) |
| C4 | external project folder | spawnSync git symbolic-ref --short HEAD with cwd = project folder | server/src/http/featureRoutes.ts:25 (import child_process), :141 |
| C16 | NEW-wire-shapes | Type-only import of FeatureCheckRun; base_check_run field mirrored in shared type | server/src/jobs/featureStore.ts:8 and new field (+2 lines); server/src/jobs/featureJobs.ts:7; shared/api.ts (+2 lines, base_check_run) |
| C4 | NEW-wire-shapes | Type-only import (pre-existing line, context) | server/src/http/featureRoutes.ts:22 |
| C4 (tests) | C5 | Test harness constructs ModelManager (test only) | server/src/http/featurePlanEmptyCheck.test.ts:10; server/src/http/featureAlreadyDoneTryAgain.test.ts:10; server/src/http/featureJobAlreadyDone.test.ts:10 |
| C4 (tests) | C6 | Test harness constructs GenerationManager (test only) | server/src/http/featurePlanEmptyCheck.test.ts:9 (same import in the other two tests) |
| C4 (tests) | C7 | Test harness constructs OllamaClient (test only) | server/src/http/featurePlanEmptyCheck.test.ts:11 (same import in the other two tests) |

Edges considered and not drawn: alreadyDoneNeedsRed.test.ts imports ./featureJobs (inside C16, not a boundary). featurePlan.ts imports from featureQuestions, featureStore, scenarios, checkMenu, createProject (all inside C16, not a boundary). The FR220 (1) change in featureJobs.ts (alreadyDoneEvidence) has no new cross-component call.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Uncommitted and 0 bytes. Path is in C16's folder but there is no content to attribute. |
| server/scripts/e2e-runner-package.test.ts | Uncommitted. Test of the e2e runner in server/scripts/; no agreed component's Location covers scripts/, and no agreed responsibility matches it. |
| reports/M51 series audit.md, reports/Model roles and upgrade options.md, reports/linkedin-graphic-src/ (directory), reports/linkedin-self-fixing-loop.gif, .mp4, .png, research_notes/Model roles and upgrade options/ (directory) (14 files in total) | Uncommitted report and research material. Not implementation; outside every agreed component's Location. |

Uncommitted but attributed (not in the commit range): the 27 untracked fixture files under server/fixtures/plan-replies/replies/ and server/fixtures/red-tests/tests/ (2026-11-11 runs) are attributed to C16 as replay fixtures for its plan and red-test calls. They are not produced by this milestone's commits; see Claim vs Observation.

Count: 54 files in the change set (11 in the commit range, 43 uncommitted). 38 attributed (11 + 27), 16 unmapped (2 server files + 14 report and research files).

## Claim vs Observation

- Claimed C16 is in the diff: yes (featureJobs.ts, featurePlan.ts, featureQuestions.ts, featureStore.ts, plus tests and fixture).
- Observed C4 is not in Claimed Components: server/src/http/featureRoutes.ts (14 added lines, the runBaseChecks wiring) and three test files under server/src/http/.
- Observed NEW-wire-shapes is not in Claimed Components: shared/api.ts (2 added lines, base_check_run).
- The claimed id C16 has no entry in the `## Components` list of `.harness/architecture.md` (C1 to C15 only); it is defined in decision records D-M36-1 and later.
- Milestone Follow-ups say the plan-reply and red-test fixtures for run 2026-11-12T18-42-25-658Z-7ffwv2 were "committed with this plan". In the repository they are tracked (git ls-files lists them), but they are not in the range 679a56ea..HEAD, so they predate the baseline. They are not part of this milestone's change set.
- Milestone Evidence says the two existing HTTP test files changed by setup only with 0 lines removed. Observed: the diff for both files has additions only (0 removed lines), so this matches. The expect-line content was not compared beyond that.
- Milestone Evidence says the uncommitted untracked files "left alone and not committed". Observed: 43 untracked files exist outside .harness/ (listed under Unmapped and Components Observed above).
- Not checked here: test pass counts and replay scores claimed in Evidence (those are not derivable from the diff).
