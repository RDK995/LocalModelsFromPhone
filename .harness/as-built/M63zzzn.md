# As Built — M63zzzn

Baseline: 2802fc5170a04b257c6cc5a874c642fcf5e6f11b
Change source: git diff 2802fc5170a04b257c6cc5a874c642fcf5e6f11b HEAD (committed, 8 files, excluding `.harness/`), plus `git status --porcelain` for uncommitted work (17 files, excluding `.harness/`). HEAD at record time: 58ac3d44 on m63zzzn-dom-test-preload.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context)"]
  REG["Package registry via bun add (external, not in architecture; context)"]
  NEWE2E["NEW-e2e-loop-runner (unplanned)"]
  C16 -->|"test imports createServer from ./server (test only)"| C4
  C16 -->|"bun add --dev --exact happy-dom and @happy-dom/global-registrator at HAPPY_DOM_VERSION, run in the job worktree"| REG
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | Committed (8): `server/bun.lock`, `server/package.json`, `server/src/http/jobsDomTestPreload.test.ts` (added), `server/src/jobs/domTestPreload.ts` (added), `server/src/jobs/domTestPreload.test.ts` (added), `server/src/jobs/jobs.ts`, `server/src/jobs/taskRedGreen.ts`, `server/src/jobs/taskRedGreen.test.ts`. Uncommitted (10): `server/fixtures/plan-replies/replies/*.json` (2026-11-09 runs tbjuyo, rbu9pd, 44zbdm), attributed here because `server/src/jobs/planReplay.test.ts:7` reads that folder. | Yes (`C16` in Architecture field) |
| NEW-e2e-loop-runner | Automated e2e loop runner tests (provisional; responsibility: the runner answers a job's package request the way the owner would) | Uncommitted (1): `server/scripts/e2e-runner-package.test.ts`; imports `./e2e-runner` (line 5). | No |

Notes on C16 attribution:
- `server/src/jobs/domTestPreload.ts` is new: it writes the preload file and the `[test] preload` entry into `bunfig.toml`, and `needsDomTestPreload` detects screen-library imports (FR184 (1), (2)). This is the C16 responsibility the milestone describes.
- `server/src/jobs/jobs.ts` gains `setUpDomTestPreload` and `domPreloadForTest` (around lines 3832-3880), called before the red check (line ~3503), before the green checks (line ~3522) and after an allowed `@testing-library/<name>` npm install (line ~3468).
- `server/src/jobs/taskRedGreen.ts` gains an optional `serverFiles` input to `checkRedStage` (the red stage's other-changes check).
- `server/package.json` and `server/bun.lock` add `@testing-library/dom` and `@testing-library/react` as devDependencies. Attributed to C16 because the only server files importing them are C16 files (`jobsDomTestPreload.test.ts`, `domTestPreload.test.ts`, `domTestPreload.ts`, `jobs.ts`; `redTestShape.test.ts` imports `@testing-library/svelte`, which is not added here).
- `server/src/http/jobsDomTestPreload.test.ts` sits under `http/` but tests C16 through the job API. Attributed to C16 by responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | Package registry (external, context) | Pinned `bun add --dev --exact` of happy-dom and @happy-dom/global-registrator, run in the job worktree through the install runner | `server/src/jobs/jobs.ts` `setUpDomTestPreload` calls `(this.limits.installRunner ?? runInstall)(worktree, argv, ...)` with `argv` from `interactionDepsArgv()`; `server/src/jobs/interactionDeps.ts:35-36` returns `["bun", "add", "--dev", "--exact", ...]` |
| C16 | C4 (context) | Test-only import of the HTTP server factory to drive the job API | `server/src/http/jobsDomTestPreload.test.ts:5` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

No production edge from C16 to any other component appears in this milestone's diff. Imports inside C16 (for example `jobs.ts` importing `./domTestPreload` at line 20, and `./interactionDeps`, `./packageInstall`) stay within C16 and are not drawn. `NEW-e2e-loop-runner` has no import or call into C16 in its file; its test runs against a stub server on a loopback port, per the file's header comment.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (uncommitted) | Prose report, not system code; no component's responsibility |
| `reports/Model roles and upgrade options.md` (uncommitted) | Prose report, not system code; no component's responsibility |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (uncommitted) | Research note, not system code; no component's responsibility |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (uncommitted) | Research note, not system code; no component's responsibility |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (uncommitted) | Research note, not system code; no component's responsibility |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (uncommitted) | Research note, not system code; no component's responsibility |

## Claim vs Observation

- `NEW-e2e-loop-runner` was observed (uncommitted `server/scripts/e2e-runner-package.test.ts`) and is not in the milestone's Architecture claim (`C16`).
- `C16` is claimed. In `.harness/architecture.md`, C16 has no `### C16` heading under `## Components` (which lists C1 to C15); it is defined only in decision records (for example `### D-M36-1`, line 668). The milestone's claimed id therefore has no entry in that section to compare against.
- Uncommitted work exists outside the commit range: 10 plan-replay fixture replies (attributed to C16) and 6 report and research files (Unmapped). Recorded as observed; no judgement made.
