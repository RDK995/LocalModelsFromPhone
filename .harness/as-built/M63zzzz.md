# As Built — M63zzzz

Baseline: 7c217519c3e4a331ab0f520310060c8c65541fdd
Change source: git diff 7c217519 HEAD (plus git status --porcelain for uncommitted entries; `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (server/scripts)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C9 -->|"HTTP to test copy: /v1/projects, /v1/features, /v1/jobs (e2e-runner.ts:204, 325, 329)"| C4
  C9 -->|"spawns src/index.ts; health GET /v1/jobs (test-server.ts:217, 183)"| C4
  C9 -->|"GET only to owner's live server 127.0.0.1:7789 (e2e-runner.ts:249)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | 21: `server/scripts/e2e-checkpoint.ts`, `e2e-checkpoint.test.ts`, `e2e-driver.ts`, `e2e-driver-core.ts`, `e2e-driver-resume.ts`, `e2e-driver-resume.test.ts`, `e2e-driver-resume-loop.test.ts`, `e2e-driver-sessions.ts`, `e2e-run-table.ts`, `e2e-run-table.test.ts`, `e2e-runner.ts`, `e2e-runner-resume.test.ts`, `e2e-runner-package.test.ts` (untracked), `test-server.ts`, `test-server-run-id.test.ts`, and 6 untracked fixture JSON files under `server/fixtures/plan-replies/replies/` and `server/fixtures/red-tests/tests/` (run `9hursh__f88d18c6`) | No |
| C4 | Server HTTP layer | 0 changed. Context only: the milestone's scripts send it HTTP requests and launch a copy of it. | No (not in the claimed list; not changed) |

Basis for C9: `.harness/architecture.md` D-M63zi-1 places `server/scripts/test-server.ts` in the C9 role, and D-M63zs-1 places the e2e driver (`e2e-driver.ts`, `e2e-driver-core.ts`, `e2e-driver-sessions.ts`) in the C9 role. The other `e2e-*` and `test-server*` files are the same test tooling around the runner and test server. Nothing in the change set is under `server/src/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-runner.ts`) | C4 (test copy, loopback port) | HTTP requests: `GET /v1/jobs`, `GET /v1/features`, `POST /v1/projects`, `POST /v1/features`, `POST /v1/jobs/{id}/resume`, `POST /v1/features/{id}/plan/approve`, `POST /v1/jobs/{id}/sign-off/approve` and others | `server/scripts/e2e-runner.ts:204` (`fetch(\`${base}${path}\`)`), `:260-261`, `:325`, `:329`, `:375`, `:422`; base URL `:568` |
| C9 (`test-server.ts`) | C4 | Launches `bun src/index.ts` as a child process on the test port, then polls `GET /v1/jobs` to see it answer | `server/scripts/test-server.ts:217` (`spawn(process.execPath, ["src/index.ts"]`), `:183` (`fetch(\`http://127.0.0.1:${port}/v1/jobs\`)`) |
| C9 (`e2e-runner.ts`) | C4 (owner's live copy, context) | Read-only `GET` requests with the owner's token, for the busy check | `server/scripts/e2e-runner.ts:249` (`fetch(\`${real.baseUrl}${path}\`, { method: "GET" ...})`); restriction to GET in `server/scripts/e2e-driver-sessions.ts:86, 143` |

Not drawn: the driver's child processes (`claude` sessions, `caffeinate`, `bun`) — no agreed component is on the other end. The milestone's code imports no module from `server/src/`; the only shared name is the HTTP route set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Untracked document; no import or reference from the milestone's code; no agreed component. |
| `reports/Model roles and upgrade options.md` (untracked) | Untracked document; no reference from the milestone's code; no agreed component. |
| `reports/linkedin-graphic-src/` (untracked directory) | Graphic source; not code; no agreed component; no reference from the milestone's code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked) | Media files; no reference from the milestone's code; no agreed component. |
| `research_notes/Model roles and upgrade options/` (untracked directory: `claude_tier_routing.md`, `job_model_candidates.md`, `review_chat_research_models.md`, `runtime_reliability_levers.md`) | Research notes; not code; no agreed component. |

## Claim vs Observation

- Claimed `C16` (jobs and projects, `server/src/jobs/`): the change set contains no file that constitutes C16. The diff touches only `server/scripts/`. No file under `server/src/` (including `server/src/jobs/`, `server/src/http/projectRoutes.ts`, `server/src/http/featureRoutes.ts`) changed in this range. C16 observed: none.
- Observed `C9` (Mac ops tooling): not in the milestone's claimed components.
- Uncommitted at the time of recording: `server/scripts/e2e-runner-package.test.ts` and the six fixture JSON files were untracked (`git status --porcelain`). They are included in the change set above.
