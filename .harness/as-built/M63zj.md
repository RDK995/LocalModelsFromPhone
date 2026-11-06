# As Built — M63zj

Baseline: a918d0743a4a9545296c13f3d4efba64bc56a48e
Change source: git diff a918d0743a4a9545296c13f3d4efba64bc56a48e HEAD (branch m63zj-runner), plus git status --porcelain for uncommitted files outside .harness/. No tracked file has uncommitted changes; the only uncommitted entries are untracked files listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test tooling in server/scripts/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9 -->|"HTTP with bearer token to /v1/projects, /v1/features/..., /v1/jobs/... (runner calls)"| C4
  C9 -->|"starts a second server copy on the test port (test-server start, from the test file)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, per decision D-M63zi-1, which assigns that role to C9) | `server/scripts/e2e-runner.ts` (added, 334 lines), `server/scripts/e2e-runner.test.ts` (added, 313 lines), `server/scripts/fixtures/e2e/shout-feature.json` (added, 6 lines) | Yes (`### Architecture` field lists C9) |

Context only, not observed in this change set: C4 (server HTTP layer) is named by the runner's requests and by the test's server start, but no changed file is under `server/src/http/`. See Claim vs Observation.

The runner is not attributed to C2 (App server client, `mobile/src/api/`). It makes HTTP calls to the same route family, but it lives in `server/scripts/`, is not part of the phone client, and no file under `mobile/` changed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`server/scripts/e2e-runner.ts`) | C4 (server HTTP routes) | HTTP requests with `Authorization: Bearer` and JSON bodies: `POST /v1/projects` (line 157), `POST /v1/features` (161), `GET /v1/features/:id` (167), `POST /v1/features/:id/enough` (181), `POST /v1/features/:id/answers` (185), `POST /v1/features/:id/plan/approve` (191), `GET /v1/jobs/:id` (214, 237), `POST /v1/jobs/:id/approve` (221), `GET /v1/jobs/:id/sign-off` (225), `POST /v1/jobs/:id/sign-off/approve` (226) | `fetch(`${base}${path}`)` with bearer header at `server/scripts/e2e-runner.ts:124-126`; call sites at the lines listed |
| C9 (`server/scripts/e2e-runner.test.ts`) | C4 (server process, pre-existing `server/scripts/test-server.ts`, context) | Test starts a second copy of the server on a free loopback port with a temp home before the runner is spawned | `server/scripts/e2e-runner.test.ts:7` (imports `start`, `stop` from `./test-server`), `:122` (`await start(opts)`); `test-server.ts` header states it runs `src/index.ts` |

Not drawn, not a component:
- The runner runs the local `git` CLI (`rev-parse HEAD` at `server/scripts/e2e-runner.ts:263`, `log` at `:289` and `:293-298`). Git is not an agreed component.

Intra-component (not drawn): `e2e-runner.test.ts` spawns `scripts/e2e-runner.ts` (lines 148, 243, 265) and imports `./fake-ollama` (line 6) and `./test-server` (line 7). All are C9 tooling.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked, outside any commit of this milestone. Its path is a report note; it is not under any agreed component's Location. Contents not read. |
| `reports/Model roles and upgrade options.md` | Untracked, outside any commit of this milestone. A report note, not under any component's Location. Contents not read. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked, outside any commit of this milestone. A research note, not under any component's Location. Contents not read. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Same as above. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Same as above. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Same as above. |

Excluded per instructions: `.harness/` (including the untracked `.harness/evidence/M63zj-review.log`).

## Claim vs Observation

- `### Architecture` claims C4. No file in the change set is under `server/src/http/` or otherwise constitutes C4's responsibility. The runner calls C4 routes, which is an edge to C4, not C4 itself.
- `### Architecture` claims C16. No file in the change set is under `server/src/jobs/` or otherwise constitutes C16's responsibility. Separately, `.harness/architecture.md` has no `### C16` entry in its `## Components` section; C16 is described only in decisions (for example D-M36-1 "New server component C16 (jobs and projects)" and later decisions).
- C9 is claimed and observed.
