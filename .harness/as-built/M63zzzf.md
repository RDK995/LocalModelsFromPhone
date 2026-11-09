# As Built — M63zzzf

Baseline: 9c646f32816633c507ac628cc14f6d185ea83541
Change source: git diff 9c646f32816633c507ac628cc14f6d185ea83541 699a0cd8 (HEAD at record time), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  GIT["git CLI (external process, context)"]
  BUNUV["bun / uv CLIs (external process, context)"]
  NEW1["NEW-e2e-runner-tooling (unplanned)"]
  C16 -->|"git diff --name-only and git show HEAD:package.json in the job worktree (jobs.ts, taskGuards git helper)"| GIT
  C16 -->|"runInstall with bun install --frozen-lockfile, bun install, uv lock --check, uv lock, uv sync (jobs.ts syncLockfile and FR176 (2) block)"| BUNUV
  C16 -->|"test-only: jobsLockfileSync.test.ts imports createServer (C4)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (job lifecycle, job worktrees, commands run in them) | `server/src/jobs/lockfileSync.ts` (added); `server/src/jobs/lockfileSync.test.ts` (added); `server/src/http/jobsLockfileSync.test.ts` (added, job-API tests; file sits in C4's folder but tests C16 through `createServer` and `createProject`); `server/src/jobs/jobs.ts` (modified); `server/src/jobs/jobStore.ts` (modified, one line: `JobCheck` check union widened to include `"lockfile_sync"`) | Yes (Architecture field: C16) |
| NEW-e2e-runner-tooling | Tests for the e2e runner's answers to a job's package requests (dev harness, not a product responsibility of any agreed component) | `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted; imports `./e2e-runner`, which is not in this change set) | No |

Notes on C16 files: `lockfileSync.ts` is a pure helper (manifest and lockfile names, dependency-section comparison, frozen-check and sync argv). `jobs.ts` changes are in two places: the FR176 (2) sign-off backstop before `captureSignOff` (around line 2700) and the FR176 (1) commit-time sync inside `guardAndCommit` plus the private `syncLockfile` method (around lines 3929 and 3964).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/jobs.ts`) | git CLI (external) | `git diff --name-only <base_commit> HEAD` and `git show HEAD:<manifest>` / `git show <base_commit>:<manifest>` run in the job worktree, through `git` imported from `./taskGuards` | `jobs.ts` line 39 (`import { ... git ... } from "./taskGuards"`); `jobs.ts` FR176 (2) block (around line 2700); `jobs.ts` guardAndCommit FR176 (1) block (around line 3929) |
| C16 (`server/src/jobs/jobs.ts`) | bun / uv CLIs (external) | Frozen check and sync commands run in the job worktree through the install runner: `bun install --frozen-lockfile`; `bun install`; `uv lock --check`; `uv lock`; `uv sync` | `jobs.ts` line 20 (imports `runInstall`, `INSTALL_TIMEOUT_MS`); `jobs.ts` `syncLockfile` (around line 3964) and FR176 (2) block call `(this.limits.installRunner ?? runInstall)(worktree, argv, ...)`; argv defined in `server/src/jobs/lockfileSync.ts` `frozenCheckArgv` and `syncArgvs`; `runInstall` body in `server/src/jobs/packageInstall.ts` lines 90-96 |
| C16 (`server/src/http/jobsLockfileSync.test.ts`, test only) | C4 Server HTTP layer (context) | Test file builds the real router with `createServer` and drives the job routes; no production code path added | `jobsLockfileSync.test.ts` line 5 (`import { createServer, setValidToken, ... } from "./server"`), line 57 (`createServer({`) |

Intra-component, not drawn as boundary crossings: `jobs.ts` imports `dependencySectionsChanged`, `frozenCheckArgv`, `lockFiles`, `lockfileToCommit`, `manifestFile`, `syncArgvs` from `./lockfileSync` (`jobs.ts` line 40); `jobsLockfileSync.test.ts` imports `createProject` from `../jobs/createProject` (line 6); `lockfileSync.test.ts` imports the helper it tests.

No edge is drawn for `NEW-e2e-runner-tooling`: its only import is `./e2e-runner` (not in the change set), and its stub server is local to the test file; no code in the change set posts to C4 or C16 from it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown audit report. A document, not code or a system responsibility of any component. Uncommitted, outside the baseline..HEAD range. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report. A document, not code or a system responsibility of any component. Uncommitted, outside the baseline..HEAD range. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. A document, not code. Uncommitted, outside the baseline..HEAD range. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. A document, not code. Uncommitted, outside the baseline..HEAD range. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. A document, not code. Uncommitted, outside the baseline..HEAD range. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. A document, not code. Uncommitted, outside the baseline..HEAD range. |

## Claim vs Observation

- Claimed C16 (Architecture field): observed. The commit range contains C16 files (`lockfileSync.ts`, `jobs.ts`, `jobStore.ts`, and the two new test files).
- `.harness/architecture.md` `## Components` lists C1 through C15 only. C16 is defined in decision D-M36-1 (architecture.md line 668, "New server component C16 (jobs and projects)"), not in the Components section. The id C16 in the milestone resolves through that decision record.
- Observed `NEW-e2e-runner-tooling` (`server/scripts/e2e-runner-package.test.ts`) is not claimed by the milestone. It is uncommitted (untracked), outside the baseline..HEAD range, and the milestone's Baseline note states it is not owned by this milestone.
- Uncommitted files under `reports/` and `research_notes/` are present in the working tree, outside the milestone's commit range, and are not attributed to any component (see Unmapped Files).
