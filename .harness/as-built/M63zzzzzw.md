# As Built — M63zzzzzw

Baseline: db1309f278d0c5ba0aa635bfe850f33ebd5fd30e
Change source: git diff db1309f278d0c5ba0aa635bfe850f33ebd5fd30e HEAD (committed, 11 files), plus git status --porcelain for uncommitted work (88 files, listed under Unmapped Files and Components Observed). HEAD at recording: 66873133.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (test tooling in server/scripts)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  EXT["Project typecheck command, spawned in the job worktree (external, context)"]
  C16 -->|"spawns the project's typecheck_file command on a red test"| EXT
  C16 -->|"type imports and ollama.chat calls (pre-existing)"| C7
  C16 -.->|"tests drive createServer (test-only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | Committed (11): `server/src/jobs/jobs.ts`, `server/src/jobs/redEditCheck.ts`, `server/src/jobs/redRules.ts`, `server/src/jobs/taskRedGreen.ts`, `server/src/jobs/redMatcherMessage.test.ts`, `server/src/jobs/redTypecheckGate.test.ts`, `server/src/jobs/redTypecheckGateTimeout.test.ts`, `server/src/http/jobsRedCrash.test.ts`, `server/src/http/jobsRedGreenLockedTypecheck.test.ts`, `server/src/http/jobsRedMatcherMessage.test.ts`, `server/src/http/jobsRedTypecheckGate.test.ts`. Uncommitted replay fixtures (72): `server/fixtures/plan-replies/replies/*.json` (46) and `server/fixtures/red-tests/tests/*.json` (26), read by C16 tests (for example `server/src/jobs/redMatcherMessage.test.ts:8`, `server/src/jobs/redReplayCertain.test.ts:7`, `server/src/jobs/planReplay.test.ts:7`). | Yes |
| C9 | Mac ops tooling | Uncommitted (1): `server/scripts/e2e-runner-package.test.ts`. Attributed to C9 by the test-tooling role recorded in D-M63zi-1 and D-M63zs-1 (`server/scripts/`). Its header cites M63zx, not this milestone. | No |

No new (NEW-*) component was observed. The red-check and typecheck gate code is job-lifecycle code (`server/src/jobs/`), attributed to C16 under its D-M36-1 responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | External project typecheck command (context) | A spawned process: the project's `typecheck_file` command, with `{file}` replaced by the red test path, run in the job worktree | `server/src/jobs/taskRedGreen.ts:198-200` (`typecheckArgv`, `await run(typecheckArgv, worktree, timeoutMs)`); `run` at `server/src/jobs/taskChecks.ts:145-148` (`Bun.spawn(argv, { cwd, ... })`) |
| C16 | C7 Ollama client (context, pre-existing) | Type imports and calls to the chat client. Not added by this milestone; the same imports and calls exist at the baseline (lines 10-11, 6427, 6441 there). | `server/src/jobs/jobs.ts:10-11` (`import type { OllamaChatClient } from "../generations/manager"`, `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`); calls at `server/src/jobs/jobs.ts:6447`, `:6461` (`this.ollama.chat(...)`) |
| C16 (tests) | C4 HTTP layer (context, test-only) | The C16 job tests start the C4 server and call its routes | `server/src/http/jobsRedTypecheckGate.test.ts:5`, `server/src/http/jobsRedMatcherMessage.test.ts:5` (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`); `server/src/http/jobsRedCrash.test.ts` (same import at baseline) |

No edge was drawn for C9. `server/scripts/e2e-runner-package.test.ts` imports only `./e2e-runner` (line 6), which is inside `server/scripts/`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Uncommitted and 0 bytes. The file name matches no agreed responsibility, and the content gives no basis to attribute it. |
| `reports/M51 series audit.md` | Uncommitted report document. It is not code and no component's responsibility covers it. |
| `reports/Model roles and upgrade options.md` | Uncommitted report document. Same reason. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Uncommitted media files. Not code, and no component's responsibility covers them. |
| `reports/linkedin-graphic-src/` (directory) | Uncommitted graphic source files. Not code, and no component's responsibility covers them. |
| `research_notes/Model roles and upgrade options/` (directory) | Uncommitted research notes. Not code, and no component's responsibility covers them. |

The report and research entries above (directories included) total 14 files. Together with `orkerTurn.ts` that is the 15 Unmapped files of the 99-file change set (committed 11, uncommitted 88).

## Claim vs Observation

- C16 is claimed and observed (committed red-check, typecheck-gate and matcher-message changes in `server/src/jobs/` and the job tests in `server/src/http/`).
- C9 is observed (`server/scripts/e2e-runner-package.test.ts`, uncommitted) and was not claimed.
- Uncommitted work is present in the working tree: 88 non-harness files (72 replay fixtures, 1 C9 test file, 1 empty file, 14 report and research files). The commit rule did not cover them.
