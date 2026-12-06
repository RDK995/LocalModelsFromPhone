# As Built — M63zzw

Baseline: 86aa82ca473a851065499efbf09600dd99b723df
Change source: git diff 86aa82ca473a851065499efbf09600dd99b723df HEAD (HEAD 9ddd62a6), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test-loop role, server/scripts/)"]
  C4["C4 — Server HTTP layer (test instance, context)"]
  C16["C16 — Jobs and projects (context)"]
  C9 -->|"POST /v1/projects; reads 409 name_taken"| C4
  C9 -->|"reads test home projects.json (project names)"| C16
```

Within-C9 links (driver to test-server script, driver to runner) are not drawn; they are listed under Edges Observed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test-loop role, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-driver-leftover.test.ts` (A), `server/scripts/e2e-runner-leftover.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (untracked, not committed) | No. The milestone's Architecture field names C16 only. |
| C4 | Server HTTP layer | none changed in this milestone (context only: the runner calls its `POST /v1/projects` on the test instance) | Not claimed by this milestone. |
| C16 | Jobs and projects | none changed in this milestone (context only: `projects.json` read by the driver) | Claimed. No file in the change set constitutes C16. |

Note on the C9 attribution: `## Components` in `architecture.md` gives C9 as `ops/` installers. Decision records D-M63zi-1 and D-M63zs-1 place Mac-side test tooling in `server/scripts/` in the C9 role. The runner (`e2e-runner.ts`) is not named in any decision record; it is attributed to C9 here because it is the sibling of the driver and test server that those records place in that role, and its responsibility (driving a feature through the server and writing the run folder) is test tooling.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-runner.ts) | C4 (test instance) | HTTP `POST /v1/projects`; the 409 `name_taken` body is read to choose the reason text | `server/scripts/e2e-runner.ts` request helper `fetch(\`${base}${path}\`, …)` (around line 196); new branch `const leftover = method === "POST" && path === "/v1/projects" && res.status === 409 && json?.error === "name_taken";` (diff hunk `@@ -224,7 +224,10 @@`) |
| C9 (e2e-driver.ts) | C16 (data file) | Read-only read of the test home's `projects.json`, checking whether a project with the feature's name is listed | `server/scripts/e2e-driver.ts` `leftoverListed()`: `readFileSync(cfg.testProjectsFile, "utf8")` then `file.projects.some(p => p?.name === feature)`; `testProjectsFile` defaults to `testServerPaths(defaultTestHome()).projectsFile` in `paths()` |

Within-C9 edges, not counted as boundary crossings:

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-driver.ts) | C9 (test-server.ts) | Imports `defaultTestHome`, `testServerPaths`; runs the test-server command for stop, status, move-aside, start | `import { defaultTestHome, testServerPaths } from "./test-server";` in e2e-driver.ts; `testServer([...])` calls inside `restartServer()` |
| C9 (e2e-driver.ts) | C9 (e2e-runner.ts) | Imports `newRunId`; spawns the runner command for the run step | `import { newRunId } from "./e2e-runner";`; `spawn(cmd.cmd, cmd.args, …)` in the run step |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked, outside `server/` and `.harness/`; no reference to M63zzw found in the milestone's records; no agreed component location matches. |
| `reports/Model roles and upgrade options.md` | Untracked, outside `server/` and `.harness/`; same reason. |
| `research_notes/Model roles and upgrade options/` | Untracked directory, outside `server/` and `.harness/`; same reason. |

## Claim vs Observation

- Claimed C16 (Architecture field of M63zzw): the change set contains no file under `server/src/jobs/`, `server/src/http/` or any other C16 location. The milestone's own text (`Signals`) names only `server/scripts/e2e-driver.ts` and `server/scripts/e2e-runner.ts`, and both are test tooling. C16 was not observed.
- Observed C9 (test-loop role in `server/scripts/`): not in the milestone's Architecture field. C9 is agreed in `## Components` for `ops/`; the `server/scripts/` role is agreed only in decision records D-M63zi-1 and D-M63zs-1.
- Uncommitted file `server/scripts/e2e-runner-package.test.ts` is in the working tree (not in the baseline..HEAD range). Its header says it belongs to M63zx, not M63zzw. It is attributed to C9 by path and content and is listed in the C9 row above.
