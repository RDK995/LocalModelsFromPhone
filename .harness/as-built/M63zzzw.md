# As Built — M63zzzw

Baseline: 4e1a4af38e331626eeaf45a4e42d03cf3d830270
Change source: git diff 4e1a4af38e331626eeaf45a4e42d03cf3d830270 HEAD (committed range, 5 milestone commits plus T0 opening), and `git status --porcelain` for uncommitted work. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9["C9 — Mac ops tooling (test tooling; uncommitted file)"]
  NEWPI["NEW-package-install (unplanned) — install command run in the job worktree"]
  C16 -->|"test files import createServer (test only)"| C4
  C16 -->|"runs npm / pip install argv in the worktree"| NEWPI
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/packageInstall.ts` (M), `server/src/jobs/planAccept.ts` (M), `server/src/jobs/taskPlanDerive.ts` (M), `server/src/jobs/planAcceptSplitGoalFiles.test.ts` (A), `server/src/jobs/reactPairInstall.test.ts` (A), `server/src/http/jobsDependencyEditSync.test.ts` (A, located in C4's folder, tests C16 behaviour), `server/src/http/jobsReactPairInstall.test.ts` (A, located in C4's folder, tests C16 behaviour) | Yes (Architecture field: C16) |
| C9 | Mac ops tooling (test tooling role in `server/scripts/`, per D-M63zi-1 / D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in the commit range) | No |
| NEW-package-install | Install command process run for a job's package step (npm or pip), not a named component in the architecture | no files of its own; the process is driven by C16 code in `server/src/jobs/jobs.ts` and `packageInstall.ts` | No |

Notes on the table:
- `NEW-package-install` is an edge target, not a file group. It is listed because the code in this milestone hands an install argv to a process runner; no agreed component covers that process.
- C4 appears in the diagram as context only (its files are not in the change set). It is included because the two C16 test files import from it.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsDependencyEditSync.test.ts`, `server/src/http/jobsReactPairInstall.test.ts`) | C4 (`server/src/http/server.ts`, `createServer`, `setValidToken`) | Test-only import of the HTTP server factory | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` in both files (diff of the two new test files) |
| C16 (`server/src/jobs/jobs.ts`, `JobService`) | NEW-package-install | The install argv (`npm` or `pip` install arguments, including the react partner `react-dom@<version>` or `@types/react-dom@<version>`) passed to `runInstall` in the worktree | `result = await (this.limits.installRunner ?? runInstall)(worktree, argv, timeoutMs);` at `server/src/jobs/jobs.ts` (added and changed call sites near lines 3840 and 4165); `runInstall` defined at `server/src/jobs/packageInstall.ts:118`; partner added via `argv.push(\`${partner}@${entry.version}\`)` in `jobs.ts` |

Not drawn:
- C16 to C16 imports (`jobs.ts` importing `./packageInstall`, `./taskPlanDerive`, `./planAccept`, `./lockfileSync`) are internal to the component and are not boundary crossings.
- `packageInstall.ts` does not contain a process spawn call of its own (grep found none); how `runInstall` executes the argv was not traced further, so the edge is drawn at the level of "runs the argv", not at the level of the spawn mechanism.
- No edge to C7, C11, C13, C14 or C15 appears in this milestone's diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked. Report document. No agreed component holds a document responsibility; not inspected beyond its path. |
| `reports/Model roles and upgrade options.md` | Untracked. Report document. Same reason. |
| `reports/linkedin-graphic-src/anim.js` | Untracked. Graphic source, outside the server or app. No agreed component. |
| `reports/linkedin-graphic-src/capture.ts` | Untracked. Graphic source, outside the server or app. No agreed component. |
| `reports/linkedin-graphic-src/gen4.py` | Untracked. Graphic source, outside the server or app. No agreed component. |
| `reports/linkedin-graphic-src/self-fixing-loop.html` | Untracked. Graphic source, outside the server or app. No agreed component. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked. Binary media. No agreed component. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked. Binary media. No agreed component. |
| `reports/linkedin-self-fixing-loop.png` | Untracked. Binary media. No agreed component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked. Research note document. No agreed component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked. Research note document. No agreed component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked. Research note document. No agreed component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked. Research note document. No agreed component. |

Count: 13 unmapped of 22 files in the change set (8 committed, 1 uncommitted attributed, 13 unmapped).

## Claim vs Observation

- Claimed `C16`: present in the diff. Its files are under `server/src/jobs/` (the location given in D-M36-1) and two test files under `server/src/http/`. Matched.
- Observed `C9` (uncommitted `server/scripts/e2e-runner-package.test.ts`): not in the Architecture field of M63zzzw. The file is not in the committed range. Its header names M63zx / FR144 / AC142, not M63zzzw.
- Observed `NEW-package-install`: not a component in the architecture and not in the claim. It is a process target of C16, not a component of this milestone's code.
- Architecture note (factual): `## Components` in `architecture.md` lists C1 to C15 only. C16 is defined in Deviations entry D-M36-1 (`server/src/jobs/`), so C16's location was read from that entry.
- Unmapped files (13 untracked report and research files) are not claimed by this milestone and are listed under Unmapped, not as mismatches.

Mismatches counted: 2 (C9 observed and not claimed; NEW-package-install observed and not claimed).
