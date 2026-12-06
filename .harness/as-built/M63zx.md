# As Built — M63zx

Baseline: 38e17c064526a7a48a216f63c2672b81feca8f77
Change source: git diff 38e17c064526a7a48a216f63c2672b81feca8f77 HEAD (branch m63zx-package-answers), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-e2e-runner (unplanned; claimed as C9) — e2e feature runner, its log and report"]
  C4["C4 — Server HTTP layer (context, not changed in M63zx)"]
  NEW1 -->|"POST /v1/jobs/{id}/package/allow or /refuse (call() in e2e-runner.ts)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-runner | E2E feature runner (provisional): drives a feature against the server, answers package requests (FR144), writes the run log and report | `server/scripts/e2e-runner.ts` (M); `server/scripts/e2e-runner-package-answers.test.ts` (A, committed); `server/scripts/e2e-runner-package.test.ts` (untracked, byte-identical copy of the committed test); `server/scripts/e2e-runner-failures.test.ts` (M); `server/scripts/e2e-dry-run.test.ts` (M) | No. The milestone's Architecture field names C9. C9's Location is `ops/` and its listed responsibilities (token, LaunchAgents, Tailscale Serve, pf anchor, PWA retire, C13/C14 install) are not in this diff. No file under `ops/` changed. |
| C4 (context only) | Server HTTP layer | None changed. Route strings `/v1/jobs/{id}/package/allow` and `/refuse` exist at `server/src/http/jobRoutes.ts` lines 342 and 350 (unchanged in this range). | Yes (claimed by no one in this milestone; listed here only as the boundary target). |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-runner | C4 | HTTP POST to `/v1/jobs/{id}/package/allow` or `/package/refuse` with empty body `{}`, chosen by `packageAnswerFor` (allow only for npm under TypeScript, pypi under Python) | `server/scripts/e2e-runner.ts` line 405: `await call("POST", \`/v1/jobs/${id}/package/${answer}\`, {});`; `call()` issues `fetch(\`${base}${path}\`)` at line 196. Route targets: `server/src/http/jobRoutes.ts` lines 342, 350. |

No import edges were observed. `server/scripts/e2e-runner.ts` imports only `node:child_process`, `node:fs`, `node:path` (lines 22-24). The tests import `./e2e-runner` (same component). No import, call or spawn from the runner into C5–C14 was found in this diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (not committed). Name and location concern the M51 audit, not the e2e runner. Not opened for this record. |
| `reports/Model roles and upgrade options.md` | Untracked (not committed). Name concerns model roles, not the e2e runner. Not opened for this record. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (not committed). Name concerns model routing research; not opened. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (not committed). Name concerns model candidates research; not opened. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (not committed). Name concerns review-chat model research; not opened. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (not committed). Name concerns runtime reliability research; not opened. |

## Claim vs Observation

Claimed Components: C9.

- C9 (claimed): not observed as C9. The diff contains no file under `ops/` and none of C9's listed Mac ops responsibilities. The observed change is the e2e runner under `server/scripts/`, recorded as NEW-e2e-runner. C9 is therefore claimed but not found in the change set, and NEW-e2e-runner is observed but not claimed.
- Uncommitted duplicate: `server/scripts/e2e-runner-package.test.ts` is untracked and byte-identical to the committed `server/scripts/e2e-runner-package-answers.test.ts`. Both define `describe("the runner answers package requests (M63zx, FR144)")` at line 123.
- Uncommitted files outside `server/`: the six files under `reports/` and `research_notes/` listed under Unmapped Files are untracked and were not committed on this branch.
- Milestone text versus diff: the milestone's Signals line says "1 production file, 2-3 test files". The diff has 1 production file (`server/scripts/e2e-runner.ts`) and 4 test files (3 committed, 1 untracked duplicate).
