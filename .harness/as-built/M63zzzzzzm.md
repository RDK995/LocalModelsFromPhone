# As Built — M63zzzzzzm

Baseline: e4305cc47ce21f6bcc557885ebc7d3e8ea47ddf5
Change source: git diff e4305cc47ce21f6bcc557885ebc7d3e8ea47ddf5 HEAD (HEAD 8d19502a), excluding `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/, kits/typescript-screen/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only: 9 job test files import createServer from ./server"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 19 committed: `server/src/jobs/` 7 (`domTestPreload.ts` M, `jobs.ts` M, `taskChecks.ts` M, `rtlCleanupFixture.test.ts` A, `rtlCleanupPreload.test.ts` A, `screenKitLayRtlCleanup.test.ts` A, `taskChecksWholeSuite.test.ts` A); `kits/typescript-screen/` 3 (`README.md` M, `bunfig.toml` M, `test/rtl-cleanup.ts` A); `server/src/http/` 9 test files (`jobsDomTestPreload`, `jobsFreshRetryTestSetup`, `jobsJestDomMatchers`, `jobsJestDomTypes`, `jobsRedAlreadyDoneServerFiles`, `jobsScreenKitFallback` M; `jobsGreenWholeSuite`, `jobsGreenWholeSuiteOwnFile`, `jobsRtlCleanupPreload` A) | Yes |

Notes on attribution:
- C16 has no entry under `## Components` in `.harness/architecture.md`. Its definition is the Deviations record D-M36-1 (location `server/src/jobs/`; starter kits under `kits/<language>/`). The files above were attributed to it on that basis.
- The 9 files in `server/src/http/` sit in C4's stated Location. They were attributed to C16 because each one tests job-lifecycle behaviour (job preload, jest-dom, screen kit fallback) through `POST /v1/jobs`. No production file under `server/src/http/` changed.
- No file was attributed to a new (`NEW-`) component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files in `server/src/http/`) | C4 | Test-only import of the server factory: `createServer`, `setValidToken` | `server/src/http/jobsGreenWholeSuite.test.ts` line 5 `import { createServer, setValidToken, type OllamaStateClient } from "./server";` (same line in the other 8 job test files listed above) |

Internal C16 imports (for example `jobs.ts` importing `domTestPreload.ts`, `taskChecks.ts` importing `workerActions.ts`) stay inside C16 and are not drawn.

Generated-file writes (`setRtlCleanupPreload` writes `test/rtl-cleanup.ts` and lists it in `bunfig.toml` inside a job's project worktree) are C16 writing into a project folder. That folder is not an agreed component and no node is drawn for it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, dated before the milestone's work. Not in the baseline..HEAD range. The name does not match any agreed file. Not read further. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the baseline..HEAD range. Path is in `server/scripts/`, which D-M63zi-1 gives to C9 role, but the contents were not read and the file was not committed. Left unmapped. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/` (5 files), `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (3 files) | Untracked report and media files outside any component location. Not in the baseline..HEAD range. (10 files) |
| `research_notes/Model roles and upgrade options/` (4 files) | Untracked research notes outside any component location. Not in the baseline..HEAD range. |
| `server/fixtures/plan-replies/replies/*.json` and `server/fixtures/red-tests/tests/*.json` (95 files together) | Untracked fixture JSON, not in the baseline..HEAD range. Not individually attributed. |

Tracked files outside `.harness/` with uncommitted modifications: none (`git status --porcelain --untracked-files=no` returned nothing).

## Claim vs Observation

No mismatch.

Observed with no claim: none. Claimed with no observation: none (C16 is claimed and observed).

Not a mismatch, recorded for the reviewer: 9 changed test files are in C4's stated Location (`server/src/http/`) and are attributed to C16. C4 has no changed production file in this milestone.
