# As Built — M63zk

Baseline: 5877d67dd033fda2371371d699d034915543e56d
Change source: git diff 5877d67dd033fda2371371d699d034915543e56d HEAD (plus `git status --porcelain`, which showed three untracked paths outside the milestone's commits; see Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling"]
  C4T["C4 — Server HTTP layer (base URL the runner is given; normally the FR134 test server) (context)"]
  C4R["C4 — Server HTTP layer (owner's real server, 127.0.0.1:7789) (context)"]
  C9 -->|"HTTP: /v1/projects, /v1/features, /v1/features/{id}, /v1/features/{id}/answers|enough|plan/approve, /v1/jobs/{id}, /v1/jobs/{id}/approve|sign-off|sign-off/approve"| C4T
  C9 -->|"GET /v1/jobs and GET /v1/features only (read-only busy check, bearer token)"| C4R
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-runner.ts` (modified), `server/scripts/e2e-runner-busy.test.ts` (added), `server/scripts/e2e-runner-failures.test.ts` (added) | Yes (Architecture field) |

Context only (not observed as changed in this milestone): C4 at the base URL and at the owner's real server, reached by HTTP from C9 (see Edges Observed). C4 and C16 have no file in the change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`server/scripts/e2e-runner.ts`) | C4 (base URL; test server) | HTTP requests in the owner's phone routes: create project, create feature, answer, enough, plan approve, job read, job approve, sign-off read and approve | `server/scripts/e2e-runner.ts` line 174 `fetch(\`${base}${path}\`)`; call sites lines 273, 277, 286, 301, 312, 316, 322, 345, 356, 360, 361, 372 |
| C9 (`server/scripts/e2e-runner.ts`) | C4 (owner's real server, 127.0.0.1:7789 by the loop's routine) | GET `/v1/jobs` and GET `/v1/features` only, bearer token read from a file | `server/scripts/e2e-runner.ts` line 216 `fetch(\`${real.baseUrl...}${path}\`, { method: "GET", ... })`; lines 227-228 `get("/v1/jobs")`, `get("/v1/features")`; header comment lines 9-13 |

Not drawn as edges:
- `e2e-runner-busy.test.ts` and `e2e-runner-failures.test.ts` import `./e2e-runner` (lines 7 and 8 respectively), `./test-server` and `./fake-ollama`. These are inside C9's `server/scripts/` and are not component boundary crossings.
- `e2e-runner.ts` runs `git log` through `execFileSync` (line 440) on the project folder. This is a subprocess call to the git tool, not a component.
- No file in the change set imports from `server/src/`. C16 is reached only through C4's routes, and no runner code calls C16 directly.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain` `??`), not in the milestone's commits. Its content is an audit report, not system code. Dated 24 Oct 2026, before this milestone. |
| `reports/Model roles and upgrade options.md` | Untracked, not in the milestone's commits. Its content is a research report on model roles, not system code. Dated 24 Oct 2026. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked, not in the milestone's commits. Research note, not system code. Dated 24 Oct 2026. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked, not in the milestone's commits. Research note, not system code. Dated 24 Oct 2026. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked, not in the milestone's commits. Research note, not system code. Dated 24 Oct 2026. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked, not in the milestone's commits. Research note, not system code. Dated 24 Oct 2026. |

## Claim vs Observation

Claimed Components (from the milestone's Architecture field): C9, C4, C16.

- C9: present in the diff (three files in `server/scripts/`). Attribution rests on D-M63zi-1, which places test tooling in `server/scripts/` under the C9 role. The C9 Responsibility line in `architecture.md` does not itself list an end-to-end runner or a read-only busy check; the attribution is to that D-M63zi-1 role, not to a listed responsibility.
- C4 (claimed): no file in the change set constitutes C4. `server/src/http/` is not touched. The runner only calls C4 over HTTP.
- C16 (claimed): no file in the change set constitutes C16. `server/src/jobs/`, `server/src/features/` and the like are not touched. The runner only calls C16 behaviour through C4's routes.
- Observed but not claimed: none. The only observed component is C9, which was claimed.
- Mismatch count: 2. C4 and C16 are claimed, and neither has a file in the change set.
