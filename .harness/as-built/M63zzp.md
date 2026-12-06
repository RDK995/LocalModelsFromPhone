# As Built — M63zzp

Baseline: ad3ed5afbae5e8b9a3e1fcbdc1ff3794324135ad
Change source: git diff ad3ed5afbae5e8b9a3e1fcbdc1ff3794324135ad HEAD (5 files, committed in dea1c98e and 080bd29a), plus `git status --porcelain` for uncommitted work outside `.harness/` (7 untracked files, none modified tracked files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only imports: createServer, setValidToken from server/src/http/server.ts"| C4
```

Within C16 (not a boundary, not drawn): `server/src/jobs/jobs.ts` imports `setTsconfigForReact` from `./reactTsconfig` (jobs.ts:18) and calls `resetJobWorktree` from `./worktree` (jobs.ts:2658).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (modified, +17); `server/src/jobs/reactTsconfig.ts` (added, attributed by path and by the job-lifecycle responsibility of C16, next to `packageInstall.ts`); `server/src/jobs/reactTsconfig.test.ts` (added); `server/src/http/jobsReactTsconfig.test.ts` (added, tests job behaviour, located in C4's folder); `server/src/http/jobsSplitReset.test.ts` (added, tests job behaviour, located in C4's folder) | Yes. Claimed as `C16` in the milestone's Architecture field. Note: there is no `### C16` heading under `## Components` in `.harness/architecture.md`; C16 is defined only by D-M36-1 under `## Deviations` (line ~668, location `server/src/jobs/`). |
| C4 | Server HTTP layer (context only) | none changed by this milestone | Claimed? No (not in the Architecture field). Appears only because the two HTTP-folder tests import from it. |

No `NEW-<name>` component was found. Every changed file falls under C16's stated responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsSplitReset.test.ts`, `server/src/http/jobsReactTsconfig.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only import of `createServer`, `setValidToken`, `OllamaStateClient` | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` at jobsSplitReset.test.ts:5 and jobsReactTsconfig.test.ts:5 |

Not counted as component edges (recorded so the reviewer can see them):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| `server/src/jobs/jobs.ts` (C16) | `server/src/jobs/reactTsconfig.ts` (C16) | Function call, same component | jobs.ts:18 import; jobs.ts:3182 `setTsconfigForReact(worktree)` |
| `server/src/jobs/jobs.ts` (C16) | `server/src/jobs/worktree.ts` (C16) | Call, same component | jobs.ts:52 import; jobs.ts:2658 `await resetJobWorktree(worktree)` (the function is defined at worktree.ts:123) |
| `server/src/jobs/reactTsconfig.ts` | job worktree `tsconfig.json` on disk | File write (not a component) | reactTsconfig.ts:50 `writeFileSync(path, ...)` |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Uncommitted, outside the milestone's commits. A report document, not system code; no agreed component's responsibility. |
| `reports/Model roles and upgrade options.md` | Uncommitted, outside the milestone's commits. A report document, not system code. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Uncommitted, outside the milestone's commits. Research note, not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Uncommitted, outside the milestone's commits. Research note, not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Uncommitted, outside the milestone's commits. Research note, not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Uncommitted, outside the milestone's commits. Research note, not system code. |
| `server/scripts/e2e-runner-package.test.ts` | Uncommitted, outside the milestone's commits. It sits in `server/scripts/`, which D-M63zi-1 gives a C9 (Mac ops tooling) role, but nothing in M63zzp's commits or its Outcome text refers to it, so it is not attributed. |

## Claim vs Observation

- Claimed C16, observed C16. Matches.
- Fix (2) in the Outcome says the react-dom tsconfig set-up is applied "in both worker loops that handle add_package (~line 3156 and ~line 3370)". The code has one call site: `setTsconfigForReact` at jobs.ts:3182, inside the `add_package` branch at jobs.ts:3160. The second `add_package` branch at jobs.ts:3387 has no call to `setTsconfigForReact` and no `tsconfig_set_for_react` / `tsconfig_not_set` event (grep of jobs.ts for `tsconfig` returns only lines 18 and 3181-3189).
- Fix (1) in the Outcome describes only the reset after a usable split. The code also prunes `job.protected_tests` after the reset at jobs.ts:2660 (`filter` by `existsSync` and `sha256Of`). The Evidence section records this as T1b; the Outcome's Fix text does not mention it. The code has it.
- The Architecture field and the diff agree that the change is inside C16. No other component is touched by committed code.
- Seven untracked files outside `.harness/` exist in the working tree (see Unmapped Files). None is in the milestone's commits. Their presence is recorded, not attributed.
- Architecture-side: `## Components` lists C1 to C15 only. C16 is introduced by D-M36-1 (`.harness/architecture.md` ~line 668) and is used by later Deviations and by M64's Architecture field.
- The Outcome's statement that no existing expect line changes is consistent with the diff: 527 insertions and 0 deletions, all in added test files plus the jobs.ts additions shown above; no existing test file is modified.
