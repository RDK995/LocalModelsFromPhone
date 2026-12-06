# As Built — M63zzzzzzzb

Baseline: 81731f2918c8203c7bc442e247fdba77aed19531
Change source: git diff 81731f2918c8203c7bc442e247fdba77aed19531 HEAD (HEAD 3c410e43, branch m63zzzzzzzb-getting-ready-restart), excluding `.harness/`. Commits in range: 0c252fb4 (handoff), b5732499 (T1), 3c410e43 (implementation complete). `git status --porcelain` shows no modified tracked files under `server/`; it shows 143 untracked files outside `.harness/` (see Unmapped Files), none of which is in the commit range.

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (feature code, D-M36-1 / D-M53-1)"]
  C5["C5 — Model manager (context, test import only)"]
  C6["C6 — Generation manager (context, test import only)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"startup: resumeGettingReadyJob(jobId) for each getting_ready job (featureRoutes.ts ~L300-315)"| C16
  C4 -->|"startup: jobService.list() and jobService.stopGettingReady(id, reason) (featureRoutes.ts ~L300-315; jobs.ts L1211, L1303)"| C16
  C4 -->|"rewriteDeps(): store, createJob, jobService.createGettingReady/startGettingReady/stuckGettingReady/stopGettingReady, onWait (featureRoutes.ts ~L107-117)"| C16
  C16 -->|"deps.chat = featureModel (featureRoutes.ts L115) → JobService.featureModelChat (jobs.ts L7437)"| C7
  C4 -.->|"test imports only (featureGettingReadyRestart.test.ts L9-14)"| C5
  C4 -.->|"test imports only"| C6
  C4 -.->|"test imports only"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/featureRoutes.ts` (modified: `rewriteDeps()` helper, startup hand-back loop for `getting_ready` jobs, `resumeGettingReadyJob` import); `server/src/http/featureGettingReadyRestart.test.ts` (added, 222 lines, test) | Yes (Claimed Components: C4) |
| C16 | Jobs and projects (feature job lifecycle) | `server/src/jobs/featureRewrite.ts` (modified: new exported `resumeGettingReadyJob`, import of `gettingReadyStartupStoppedWords`); `server/src/jobs/featureJobs.ts` (modified: new exported `gettingReadyStartupStoppedWords`) | Yes (Claimed Components: C16). Note: C16 has no entry in the `## Components` section of `architecture.md` (which ends at C15); it is agreed only through D-M36-1 (`server/src/jobs/`) and its amendments D-M53-1, D-M54-1, D-M55-1, D-M57-1, D-M58-1. |
| C7 | Ollama client (context, not changed) | — (no file in change set) | Yes, but not a component this milestone touched |
| C5 | Model manager (context, not changed) | — | No; reached only by a test import |
| C6 | Generation manager (context, not changed) | — | No; reached only by a test import |

No `NEW-*` component was observed. The milestone's code is inside C4 and C16 only.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Startup hand-back: each job in state `getting_ready` is passed to `resumeGettingReadyJob(rewriteDeps(), job.id)`, or stopped via `stopGettingReady` when feature jobs cannot be made ready again. New in this milestone. | `server/src/http/featureRoutes.ts` line 19 (import of `resumeGettingReadyJob` from `../jobs/featureRewrite`); startup loop with comment `// FR263 (5), (7)` around line 300 calling `jobService.list()` and `resumeGettingReadyJob` |
| C4 | C16 | `jobService.list()` (filter for `state === "getting_ready"`) and `jobService.stopGettingReady(id, reason)`. Method bodies pre-existing in C16 and not changed. | `server/src/http/featureRoutes.ts` startup loop; `server/src/jobs/jobs.ts` L1303 `list(): Job[]`, L1211 `stopGettingReady(id, reason)` |
| C4 | C16 | Feature-job rewrite dependencies (store, createJob, getting-ready create/start/stuck/stop on JobService, onWait). Edge pre-existing; moved into a `rewriteDeps()` helper in this milestone, same members. | `server/src/http/featureRoutes.ts` ~L107-117 (`const rewriteDeps = (): FeatureRewriteDeps => ({ ... })`) |
| C16 | C7 (context) | Feature-model chat call made by the rewrite (`deps.chat`), which is the `featureModel` passed into C4's route builder. Pre-existing; not changed in this milestone. | `server/src/http/featureRoutes.ts` L115 `chat: featureModel!`; `server/src/jobs/jobs.ts` L7437 `async featureModelChat(`; `server/src/index.ts` L51 imports `OllamaClient` (wiring not traced further) |
| C4 (test) | C5, C6, C7, C16 (test) | Test file constructs a real server over saved state with `createServer`, `FeatureStore`, `createProject`, `GenerationManager`, `ModelManager`, `OllamaClient`, and a fake Ollama from `server/scripts/fake-ollama.ts`. Test-only; not a runtime edge. | `server/src/http/featureGettingReadyRestart.test.ts` lines 1-14 (imports) |

Internal to C16 (not a boundary, not drawn): `server/src/jobs/featureRewrite.ts` line 9 imports `gettingReadyStartupStoppedWords` from `./featureJobs`, and `resumeGettingReadyJob` calls `rewriteAndStart` in the same file.

## Unmapped Files

Untracked files outside `.harness/` (143 entries from `git status --porcelain --untracked-files=all`). None is in the commit range `81731f29..HEAD`. None is attributed to C4 or C16 or to any other component.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, name looks truncated (`orkerTurn` rather than a recognisable responsibility). Not in the commit range; no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test for the e2e runner's package answers (its header cites M63zx / FR144). Not in the commit range and not part of this milestone's responsibility; not attributed. |
| `server/fixtures/plan-replies/replies/*.json` (≈ 60 files) | Untracked recorded replies with filenames dated 2026-11-11 to 2026-11-21. Test fixtures from earlier runs; not in the commit range. |
| `server/fixtures/red-tests/tests/*.json` (≈ 67 files) | Untracked recorded red tests with filenames dated 2026-11-11 to 2026-11-21. Test fixtures from earlier runs; not in the commit range. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/` | Untracked documents and media outside the server code. Not a system component. |

## Claim vs Observation

- Claimed `C4`: observed (`server/src/http/featureRoutes.ts`, plus the new test file under `server/src/http/`).
- Claimed `C16`: observed (`server/src/jobs/featureRewrite.ts`, `server/src/jobs/featureJobs.ts`).
- Observed `C16` is not listed in the `## Components` section of `architecture.md`; its location and responsibility are recorded only in D-M36-1 and later decision records. This is a fact about the document, recorded for the reviewer.
- No observed component was unclaimed. No claimed component was missing from the diff.
- Edges C4→C16 are the only runtime boundary crossings in the change set. No C4→C5, C4→C6 or C16→C5/C6 runtime edges exist in the diff.
