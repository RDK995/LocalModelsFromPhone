# As Built — M63zzzzg

Baseline: 3aa5ec2bfb3223b19127c694ffed1966af068986
Change source: git diff 3aa5ec2b HEAD (5 commits: 32b53266, 8ade1b61, 5ad471eb, feafb534, 690e4e03), plus `git status --porcelain` for uncommitted entries (excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context, test import only)"]
  BUN["bun install / bun test child processes (local tooling, not a component)"]
  C16 -->|"type import OllamaChatClient (pre-existing, jobs.ts:9)"| C6
  C16 -->|"type import OllamaChatRequest/Response (pre-existing, jobs.ts:10)"| C7
  C16 -->|"spawns install argv from jestDomInstallArgv / runInstall (jobs.ts setUpJestDomMatchers)"| BUN
  C4 -->|"test file imports createServer (jobsJestDomMatchers.test.ts:5)"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | 12 committed: `server/src/jobs/domTestPreload.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/redCrash.ts` (M), `server/src/jobs/redCrash.test.ts` (M), `server/src/jobs/redCrashJest.test.ts` (A), `server/src/jobs/jestDomMatchers.test.ts` (A), `server/src/jobs/jestDomVersion.test.ts` (A), `server/src/http/jobsJestDomMatchers.test.ts` (A, C4 folder, tests C16 jobs behaviour), `server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a1.json` (A), `...__t0-a4.json` (A), `server/fixtures/plan-replies/replies/...__plan-1.json` (A), `...__split-1.json` (A) | Yes (claimed as C16 for this milestone) |
| C6 | Generation manager | 0 changed; referenced by one pre-existing type import in changed `jobs.ts` | No (context only) |
| C7 | Ollama client | 0 changed; referenced by one pre-existing type import in changed `jobs.ts` | No (context only) |
| C4 | Server HTTP layer | 0 changed; one changed test file lives under `server/src/http/` and imports it | No (context only) |

Notes on attribution of C16 files:
- `domTestPreload.ts` adds `setJestDomPreload`, `JEST_DOM_MATCHERS`, `usesJestDomMatchers` and the `test/jest-dom.ts` preload source (FR203 (1)).
- `jobs.ts` adds `setUpJestDomMatchers` and the wiring that calls it from the test-setup path (FR203 (1)).
- `redCrash.ts` adds `"jest"` to the list of test-runner module names moved into the bun:test import (FR203 (2)).
- Fixtures are recorded replies and red-test sources for the `66jqk4` test case; they are test data for C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 (context) | Type-only import of `OllamaChatClient` (pre-existing line, not changed in this milestone) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 (context) | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` (pre-existing line, not changed) | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 | local tooling (not a component) | Child process running the install argv for `@testing-library/jest-dom` in the job worktree (new in this milestone) | `server/src/jobs/jobs.ts` (`setUpJestDomMatchers`: `jestDomInstallArgv()` then `runInstall`); `server/src/jobs/domTestPreload.ts` (`jestDomInstallArgv` / `jestDomLabel` exports) |
| C4 (test) | C16 | Test file in C4's folder imports `createServer` and C16 modules | `server/src/http/jobsJestDomMatchers.test.ts:5-8` (`import { createServer } from "./server"`, `createProject`, `interactionDepsArgv`, `domTestPreload`) |

No edge from C16 into C13, C14, C15 or the phone components (C1–C3) was found in the changed files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, mtime Nov 10. Name does not match any agreed responsibility and it has no content. Likely a stray file; not attributed. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked (not in any commit in the range). Tests `./e2e-runner` (e2e harness tooling under `server/scripts/`), which is not an agreed component and not part of M63zzzzg's commits. Could not confirm it belongs to this milestone. |
| `reports/M51 series audit.md` | Untracked report file outside any component path; not part of this milestone's commits. |
| `reports/Model roles and upgrade options.md` | Untracked report file outside any component path; not part of this milestone's commits. |
| `reports/linkedin-graphic-src/` | Untracked directory outside any component path; not part of this milestone's commits. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked binary outside any component path; not part of this milestone's commits. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked binary outside any component path; not part of this milestone's commits. |
| `reports/linkedin-self-fixing-loop.png` | Untracked binary outside any component path; not part of this milestone's commits. |
| `research_notes/Model roles and upgrade options/` | Untracked directory outside any component path; not part of this milestone's commits. |

## Claim vs Observation

No mismatch.

Observed as the record stands: the diff contains C16 only as the changed component. Claimed C16 is present in the diff. Uncommitted and untracked entries listed above are not part of the commit range and were not attributed to any component.
