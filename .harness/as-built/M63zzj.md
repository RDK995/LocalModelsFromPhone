# As Built — M63zzj

Baseline: 85acd476a97524a651e92ac79966874abbb3b0ab
Change source: git diff 85acd476a97524a651e92ac79966874abbb3b0ab HEAD (committed, excluding `.harness/`), plus `git status --porcelain` (uncommitted, excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, test imports only)"]
  EXT["Project's own typecheck / build / lint commands (external to the harness)"]
  C16 -->|"spawns the project's command on the job worktree (runCommandOnce, CHECK_TIMEOUT_MS)"| EXT
  C16 -.->|"test-only: imports createServer"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`; defined in Deviations D-M36-1, not in the `## Components` list) | `server/src/jobs/jobs.ts` (M); `server/src/jobs/settledCommandScenarios.ts` (A); `server/src/jobs/settledCommandScenarios.test.ts` (A); `server/src/http/jobsSettledByCommand.test.ts` (A); `server/src/http/jobsLastAttemptMislabel.test.ts` (A) | Yes |

Notes on attribution:
- The two `server/src/http/*.test.ts` files sit in C4's folder but exercise C16 job behaviour (they import `../jobs/createProject` and drive the job flow through `createServer`). Attributed to C16 by content.
- The external project commands are not a harness component and are shown only as the target of a crossing.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/jobs.ts`) | External: project's typecheck/build/lint command | Spawns the project command (split on whitespace) in the job worktree, with a timeout; result code and output read back | `server/src/jobs/jobs.ts`: `import { CHECK_TIMEOUT_MS, run as runCommandOnce, ... } from "./taskChecks"` and `const result = await runCommandOnce(command.split(/\s+/), worktree, CHECK_TIMEOUT_MS);` inside `settleScenariosByCommand` |
| C16 test files (`server/src/http/jobsSettledByCommand.test.ts`, `server/src/http/jobsLastAttemptMislabel.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only: the tests call `createServer` and `setValidToken` from C4 to drive the job flow | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` in both files |

Intra-component links (not boundary crossings, listed for completeness):
- `server/src/jobs/jobs.ts` imports `./settledCommandScenarios` (`commandSettledCandidates`, `SettledCommandName`), both C16.
- `server/src/jobs/jobs.ts` calls `sendBackMislabelled` and `settleScenariosByCommand`, both C16.

No edge to C7 (Ollama client) or C12 is added by this diff. The new code in `jobs.ts` does not call the model.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Uncommitted. Its header cites M63zx / FR144 and tests `./e2e-runner`, which is harness end-to-end tooling. No agreed component covers harness tooling, and it is outside this milestone's commit range. |
| `reports/M51 series audit.md` (untracked) | Untracked report document, not product code. No component responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | Untracked report document, not product code. No component responsibility. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Untracked research note, not product code. No component responsibility. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Untracked research note, not product code. No component responsibility. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Untracked research note, not product code. No component responsibility. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Untracked research note, not product code. No component responsibility. |

Files attributed: 5 of 12 (7 unmapped).

## Claim vs Observation

No mismatch.

Claimed `C16` is present in the diff (five files under `server/src/jobs/` and the job-level tests). No component was observed that was not claimed. Factual note, not a mismatch: `C16` is not in the `## Components` section of `architecture.md` (which lists C1–C15); its definition is in Deviations D-M36-1.
