# As Built — M63zzzzz

Baseline: 95ba99d2df0998c44ea2179ca0d0a11415b0bc31
Change source: git diff 95ba99d2 HEAD (committed, HEAD ff6cddc4, branch m63zzzzz-gate-corpus-all-gates) plus git status --porcelain (uncommitted, excluding `.harness/`)

Counts: 130 changed entries outside `.harness/` (98 committed, 32 uncommitted). Directory entries (`reports/linkedin-graphic-src/`, `research_notes/Model roles and upgrade options/`) are counted as one entry each.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  NEW1["NEW-gate-corpus (unplanned)"]
  C9["C9 — Mac ops tooling (context)"]
  NEW1 -->|"gateCorpus.test.ts imports redReplay, planReplay, featurePlan, checkMenu, jobs (checkVerdict and two others), createProject, taskRedGreen and 10 more server/src/jobs modules"| C16
  NEW1 -->|"collect-plan.ts imports planReplay"| C16
  NEW1 -->|"collect-feature.ts imports featurePlan, checkMenu, createProject"| C16
  NEW1 -->|"collect.ts imports red-test-collect"| C9
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified: `parseVerdict` and `checkVerdict` gained the `export` keyword; 2 lines changed, no other hunk) | Yes |
| NEW-gate-corpus | Gate decision corpus: labelled cases from saved runs, the collectors that write them, their replay test, and the fixtures they reference | 120 files: `server/fixtures/gate-corpus/` (README.md, collect.ts, collect-plan.ts, collect-feature.ts, collect-scenarios.ts, collect-already-done.ts, excluded.md, context-incomplete.json, 86 files under `cases/`); `server/src/jobs/gateCorpus.test.ts`; `server/fixtures/plan-replies/replies/` (2 committed, 17 untracked); `server/fixtures/red-tests/tests/` (6 untracked) | No |
| C9 | Mac ops tooling (test-tooling role in `server/scripts/`) | `server/scripts/e2e-runner-package.test.ts` (untracked; file header labels it M63zx / FR144 / AC142, not M63zzzzz) | No |

Attribution notes:
- `gateCorpus.test.ts` sits in C16's directory but its responsibility is replaying the corpus, so it is attributed to NEW-gate-corpus. Its imports are all C16 modules.
- `server/scripts/red-test-collect.ts` (imported by `collect.ts`) is pre-existing and not in the change set; it is shown only as context for the C9 edge.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-gate-corpus | C16 | Test calls into C16 gate functions (`validateFeaturePlan`, `validateFeatureChecks`, `checkMenuProposal`, `menuFor`, `checkVerdict`, `matchReviewScenarioNames`, `unanswerableObjections`, `replayRedTests`, `replayAll`, `alreadyDoneEvidence`, `checkRedStage`, `lockRedTest`, and others) | `server/src/jobs/gateCorpus.test.ts` lines 12-28 (import lines from `./redReplay`, `./planReplay`, `./featurePlan`, `./checkMenu`, `./jobs`, `./createProject`, `./taskRedGreen`, `./taskGuards`, `./featureJobs`, `./featureJobChecks`, `./scenarios`, `./redLock`, `./redContent`, `./redCrash`, `./domTestPreload`, `./featureStore`, `./projects`) |
| NEW-gate-corpus | C16 | Collector calls `replayAll`, `loadPlanReplyFixtures`, `loadAcceptedIds` | `server/fixtures/gate-corpus/collect-plan.ts` line 14 (`../../src/jobs/planReplay`) |
| NEW-gate-corpus | C16 | Collector calls `keepValidChecks`, `menuFor`, `PYTHON_COMMANDS` / `TYPESCRIPT_COMMANDS` | `server/fixtures/gate-corpus/collect-feature.ts` lines 16-18 (`../../src/jobs/featurePlan`, `checkMenu`, `createProject`) |
| NEW-gate-corpus | C9 (context) | Collector calls `collectRedTests` from pre-existing red-test tooling | `server/fixtures/gate-corpus/collect.ts` line 11 (`../../scripts/red-test-collect`) |

Not drawn as component edges:
- The collectors and `gateCorpus.test.ts` read saved run evidence under `.harness/evidence/e2e/` (`collect.ts` line 13 `EVIDENCE`, `collect-feature.ts`, `collect-scenarios.ts`, `collect-already-done.ts`). That is the harness's record, not a system component.
- `collect-scenarios.ts` and `collect-already-done.ts` import only `node:` modules, so they have no component edge.
- `e2e-runner-package.test.ts` imports `./e2e-runner` (same C9 directory; no boundary crossed).
- No `fetch`, HTTP, Ollama or port reference was found in the gate-corpus files. The corpus README states the replay uses no model, network or worktree.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, timestamp 10 Nov. The name matches no agreed component responsibility and no content exists to attribute it to one. Probably a stray file. |
| `reports/M51 series audit.md` | Untracked document. No agreed component location covers `reports/`. |
| `reports/Model roles and upgrade options.md` | Untracked document. No agreed component location covers `reports/`. |
| `reports/linkedin-graphic-src/` | Untracked directory (contents not inspected). No agreed component location covers `reports/`. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file. No agreed component location covers `reports/`. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file. No agreed component location covers `reports/`. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file. No agreed component location covers `reports/`. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (contents not inspected). No agreed component location covers `research_notes/`. |

## Claim vs Observation

- Claimed C16 is observed. The only C16 file in the committed diff is `server/src/jobs/jobs.ts`, and its change is the `export` keyword on two existing functions. The diff holds no new C16 file and no C16 behaviour change.
- Observed NEW-gate-corpus is not in the claimed components. Its files are the largest part of the change set (120 of 122 attributed files).
- Observed C9 is not in the claimed components. It appears only through `server/scripts/e2e-runner-package.test.ts`, which is untracked and labelled M63zx in its header, not M63zzzzz.
- Not a claim mismatch, recorded for completeness: the uncommitted set (32 entries) includes 23 fixture files, `e2e-runner-package.test.ts`, the 0-byte `orkerTurn.ts`, and 7 entries under `reports/` and `research_notes/`. `git status --porcelain` showed no uncommitted change to a tracked file outside `.harness/`.
- Every claimed component was found in the diff. No claimed component is missing.
