# As Built — M63zp

Baseline: f46c61a6ca292ce9597233899aab9ae8802367ea
Change source: git diff f46c61a6 553859a4 (committed range, `.harness/` excluded), plus `git status --porcelain` (uncommitted, outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling"]
  NEWLOOP["NEW-e2e-loop (unplanned) — e2e dry run and round-log helper"]
  C4["C4 — Server HTTP layer (context)"]
  NEWRUN["NEW-e2e-runner (pre-existing, context)"]
  NEWSTUB["NEW-e2e-stub (pre-existing, context)"]
  NEWLOOP -->|"imports start, stop, testServerPaths; spawns test-server move-aside"| C9
  NEWLOOP -->|"spawns e2e-runner.ts; imports featureFromFile, newRunId"| NEWRUN
  NEWLOOP -->|"imports startStubModel; passes stub URL as ollamaUrl"| NEWSTUB
  C9 -->|"spawns src/index.ts; GET /v1/jobs readiness check"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/test-server.ts` (M), `server/scripts/test-server-move-aside.test.ts` (A) | Yes (milestone Architecture field lists C9) |
| NEW-e2e-loop | e2e dry run and round-log helper (provisional, unplanned) | `server/scripts/e2e-dry-run.ts` (M), `server/scripts/e2e-round-log.ts` (M), `server/scripts/e2e-dry-run-clean-rerun.test.ts` (A), `server/scripts/e2e-round-log-standing-ok.test.ts` (A) | No |

Context only (crossed into by this change set, not themselves changed in it):

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/index.ts` (spawned by test-server.ts; not in change set) | Not in milestone's Architecture field |
| NEW-e2e-runner | e2e runner (pre-existing, no agreed component) | `server/scripts/e2e-runner.ts` | Not applicable |
| NEW-e2e-stub | e2e stub model (pre-existing, no agreed component) | `server/scripts/e2e-stub-model.ts` | Not applicable |

Attribution note: the architecture's C9 Location is `ops/`. `server/scripts/test-server.ts` is attributed to C9 because `.harness/architecture.md` (decision D-M63zi-1, around line 739) records the test-server launcher as "Mac-side test tooling in `server/scripts/` (C9 role)". The e2e dry-run and round-log files are not named by any decision in `architecture.md`; they are attributed to NEW-e2e-loop because no agreed component's responsibility lists them.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-loop | C9 | Imports of `start`, `stop`, `testServerPaths`, `TestServerOptions` from the test-server module; spawns `test-server.ts move-aside` | `server/scripts/e2e-dry-run.ts:25` (`import { start, stop, testServerPaths, type TestServerOptions } from "./test-server"`); `runMoveAside` spawns `["run", "scripts/test-server.ts", "move-aside", "--project", ...]` |
| C9 | C4 | Spawns the server entry `src/index.ts` on the test port; HTTP GET to `/v1/jobs` with bearer token as a readiness check | `server/scripts/test-server.ts:216` (`spawn(process.execPath, ["src/index.ts"], ...)`); `server/scripts/test-server.ts:182` (`fetch(\`http://127.0.0.1:${port}/v1/jobs\` ...)`) |
| NEW-e2e-loop | NEW-e2e-runner (context) | Spawns `scripts/e2e-runner.ts` as a child process with `--base-url`, `--features`, `--out-dir` args; imports `featureFromFile`, `newRunId` | `server/scripts/e2e-dry-run.ts:23` (import), `:52` (spawn of `scripts/e2e-runner.ts`) |
| NEW-e2e-loop | NEW-e2e-stub (context) | Imports `startStubModel`, `STUB_JOB_MODEL`, `FAKE_REVIEW_MODEL`; the stub's URL is passed as `ollamaUrl` in the options given to `start()` | `server/scripts/e2e-dry-run.ts:24` (import); `mainCleanRerun` sets `ollamaUrl: stub.url` in `opts` passed to `start(opts)` |

Not drawn: `test-server.ts` also runs `ps` and `lsof` via `spawnSync` (system tools, not components), and `move-aside` renames files under the test home (`~/.phone-models-test` style folders). These are filesystem and system-tool actions, not component-to-component edges, so they are not drawn.

Edges the architecture declares for C9 that this change set does not show: C9 → C8, C10, C13, C14 (listed under C9 "Depends on"). No code in this change set references them.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (in `git status` only, not in the commit range). Markdown report outside any component's Location; no agreed responsibility covers a report. |
| `reports/Model roles and upgrade options.md` | Untracked (in `git status` only). Markdown report outside any component's Location; no agreed responsibility covers it. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (in `git status` only). Research note; no agreed component covers research documents. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (in `git status` only). Research note; no agreed component covers research documents. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (in `git status` only). Research note; no agreed component covers research documents. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (in `git status` only). Research note; no agreed component covers research documents. |

Files attributed: 6 of 12 (6 committed files attributed to C9 or NEW-e2e-loop; 6 untracked files unmapped).

## Claim vs Observation

- Claimed C9 (Mac ops tooling). The change set contains C9 only through `server/scripts/test-server.ts` and its move-aside test, under the D-M63zi-1 role. None of the C9 responsibilities listed in the architecture (token creation and copy, LaunchAgent install for C4 and C8, Tailscale Serve mapping, pf anchor, PWA retirement, C13 LaunchAgent, C14 venv and Chromium install) has a file in this change set. No file under `ops/`, the C9 Location, changed.
- C9's architecture entry declares dependencies on C4, C8, C10, C13 and C14. This change set shows code edges only to C4.
- NEW-e2e-loop is observed (`e2e-dry-run.ts`, `e2e-round-log.ts`, and their two new tests) and is not claimed by the milestone's Architecture field.
- Six untracked files outside `.harness/` (two reports, four research notes) are present in the working tree, not in the commit range.
