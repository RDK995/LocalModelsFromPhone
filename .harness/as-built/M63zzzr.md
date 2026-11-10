# As Built — M63zzzr

Baseline: aa65a91314187824f561678b51795e06739a6e4a
Change source: git diff aa65a913 HEAD (committed range, 6 files) plus `git status --porcelain` (uncommitted, 7 files outside `.harness/`). Branch m63zzzr-jest-dom-types, HEAD 772a9abb.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, unchanged)"]
  C9["C9 — Mac ops tooling (uncommitted test only)"]
  C16 -->|"test-only: jobsJestDomTypes.test.ts drives createServer and job routes"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server/src/jobs/) | server/src/jobs/jobs.ts (M); server/src/jobs/domTestPreload.ts (M); server/src/jobs/jestDomTypes.test.ts (A); server/src/http/jobsJestDomTypes.test.ts (A) | Yes (Architecture field) |
| C9 | Mac ops tooling (server/scripts/ test tooling, per D-M63zi-1 / D-M63zs-1) | server/scripts/e2e-runner-package.test.ts (untracked, not in M63zzzr commits) | No |
| C4 | Server HTTP layer (context only) | none changed; touched by test import in server/src/http/jobsJestDomTypes.test.ts | No (context) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test file) | C4 | Test builds a server with `createServer` and `setValidToken`, drives the job routes | server/src/http/jobsJestDomTypes.test.ts:5 `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Within-component imports (not drawn as edges): jobs.ts imports `JEST_DOM_TYPES_FILE, needsJestDomTypes, setJestDomTypes` from `./domTestPreload`; both new tests import `./domTestPreload` and `../jobs/createProject`/`../jobs/interactionDeps`. The production change does not add a boundary crossing: `domTestPreload.ts` imports only `node:fs` and `node:path`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/package.json | Adds devDependency `@testing-library/jest-dom` 7.0.1. The server manifest is not owned by any agreed component; the only consumers of the added package are C16 test files. |
| server/bun.lock | Lockfile change accompanying the package.json devDependency (17 lines). Generated file; no component responsibility. |
| reports/M51 series audit.md | Untracked audit report, not code; no component responsibility. Unrelated to M63zzzr (dated 2026-10-24). |
| reports/Model roles and upgrade options.md | Untracked report on model roles; no component responsibility. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked research note; no component responsibility. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Untracked research note; no component responsibility. |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Untracked research note; no component responsibility. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Untracked research note; no component responsibility. |

## Files by change set

Committed (aa65a913..772a9abb):

| Status | File | Attributed to |
| --- | --- | --- |
| M | server/bun.lock | Unmapped |
| M | server/package.json | Unmapped |
| A | server/src/http/jobsJestDomTypes.test.ts | C16 |
| M | server/src/jobs/domTestPreload.ts | C16 |
| A | server/src/jobs/jestDomTypes.test.ts | C16 |
| M | server/src/jobs/jobs.ts | C16 |

Uncommitted (git status --porcelain, outside `.harness/`):

| Status | File | Attributed to |
| --- | --- | --- |
| ?? | server/scripts/e2e-runner-package.test.ts | C9 |
| ?? | reports/M51 series audit.md | Unmapped |
| ?? | reports/Model roles and upgrade options.md | Unmapped |
| ?? | research_notes/Model roles and upgrade options/ (4 files) | Unmapped |

Files attributed: 5 of 13 (C16 4, C9 1, Unmapped 8).

## Claim vs Observation

- `Claimed Components` lists C16. The committed diff contains C16 files (jobs.ts, domTestPreload.ts, two new test files). Present.
- C16 has no entry under `## Components` in architecture.md; it is defined only in Deviations D-M36-1 (location `server/src/jobs/`). Observed as C16 at the location that record gives.
- C9 was observed (server/scripts/e2e-runner-package.test.ts) but is not claimed. The file is uncommitted and its header refers to M63zx / FR144, not to M63zzzr.
- Committed C16 changes add `server/src/jobs/jobs.ts` and `domTestPreload.ts` behaviour that the Architecture field's claim would cover; no new component was observed in the committed range.
- `server/package.json` and `server/bun.lock` changed in the committed range and are not attributed to any component (see Unmapped).
