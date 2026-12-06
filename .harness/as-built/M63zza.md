# As Built — M63zza

Baseline: f15a82d8277689c2a020c6901c52a265707b1ed7
Change source: git diff f15a82d8277689c2a020c6901c52a265707b1ed7 HEAD (committed: 039e3ec7, d2da0483, c4877ebd), plus git status --porcelain (uncommitted, excluding .harness/)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (jobs.ts, loopGuards.ts)"]
  C9["C9 — Mac ops tooling (server/scripts test tooling)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test imports createServer() and drives job routes over HTTP"| C4
```

Notes on the diagram: C9 is drawn with no edge. Its one changed file (`server/scripts/e2e-runner-package.test.ts`) imports only `./e2e-runner` (same component) and starts its own stub server for the routes it exercises, so no crossing into C4 or any other component is observed. C4 is context only: it is crossed by the test in `server/src/http/jobsRedGreen.test.ts`, and no C4 file is in the change set.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (job lifecycle, red stage, loop guards) | `server/src/jobs/jobs.ts` (M); `server/src/jobs/loopGuards.ts` (M); `server/src/jobs/loopGuards.test.ts` (M); `server/src/http/jobsRedGreen.test.ts` (M; located under C4's path, attributed to C16 because its tests exercise the C16 red stage and loop guards) | Yes (the only claimed component) |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed; header tags it M63zx / FR144 / AC142) | No |
| C4 | Server HTTP layer | none in the change set (context only, crossed by one test file) | No (not claimed, not changed) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedGreen.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only: the test starts the server in-process with `createServer` and drives job routes | `server/src/http/jobsRedGreen.test.ts:5` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn as boundary edges:
- `server/src/jobs/jobs.ts:44` imports `canonicalAction, detectLoop` from `./loopGuards` (C16 internal, pre-existing import; the milestone changed the function bodies, not the import).
- `server/src/jobs/jobs.ts` imports types from `../generations/manager` (C6) and `../ollama/client` (C7) at lines 9-10. These are pre-existing and the milestone's hunks add no new call to C6 or C7, so they are not drawn.
- `server/scripts/e2e-runner-package.test.ts:6` imports `./e2e-runner` (same component, C9 role).
- `server/scripts/e2e-runner-package.test.ts:77-96` answers `/v1/projects`, `/v1/features`, `/v1/jobs/j1` routes on a stub server the test starts itself. No real C4 is contacted, so no edge to C4 is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Markdown report. It is documentation, not code, and no agreed component holds a responsibility for it. Not part of the M63zza commits. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report. Documentation, not code; no component responsibility. Not part of the M63zza commits. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes. Documentation, not code; no component responsibility. Directory contents were not enumerated. Not part of the M63zza commits. |

## Claim vs Observation

- Claimed `C16`: the diff contains C16 (`jobs.ts`, `loopGuards.ts` and their tests). Matches.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`, uncommitted): not in the claimed components. Its header tags it M63zx / FR144 / AC142, not M63zza, and it is not in the milestone's three commits. It is included here because `git status --porcelain` shows it as untracked inside the repository.
- Observed `C4` as context only: not claimed, and no C4 file is in the change set.
- Three untracked report and research paths (see Unmapped Files) are in the working tree and are not attributed to any component. They are not part of the M63zza commits.
