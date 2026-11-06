# As Built — M63zn

Baseline: 63d9cd9cfe53011011e7e0a78cda08b90475137d
Change source: git diff 63d9cd9c HEAD (branch m63zn-drop-impossible-checks), plus git status --porcelain for uncommitted work

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed; incl. its tests)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"scenario review call: reviewScenarios -> featureModelChat -> ollama.chat (jobs.ts:3604, 4329; pre-existing path)"| C7
  C16 -->|"tests call routes: createServer + fetch /v1/jobs/... (test files)"| C4
  C16 -->|"tests stub the model: OllamaClient + startFakeOllama (test files)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M); server/src/jobs/jobStore.ts (M); server/src/http/impossibleChecksRemoved.test.ts (A); server/src/http/impossibleChecksRemovedRoutes.test.ts (A); server/src/http/scenarioReviewProvableRule.test.ts (M); server/src/http/featureCheckReviewSendBack.test.ts (M) | Yes |
| C4 | Server HTTP layer (context) | None constituted by the change set. Crossed only by the test files above (import of createServer, route fetches). No non-test file under server/src/http/ changed. | Yes |
| C7 | Ollama client (context) | None constituted by the change set. server/src/ollama/ is untouched. Crossed by the review call path (unchanged call site) and by test stubs. | Yes |

No `NEW-` component was observed.

Attribution note: the four test files live under C4's Location (`server/src/http/`). They are attributed to C16 because their assertions cover the C16 scenario-review rule and its job record (`removed_checks`, `removed_checks_note`, `stuck`). Their route calls into C4 are recorded as an edge, not as C4 files.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Scenario review call on the proposal path, which the new removal branch runs before (pre-existing path; call site unchanged in this diff) | server/src/jobs/jobs.ts:3604 `await this.reviewScenarios(...)`; jobs.ts:3743 `private async reviewScenarios(`; jobs.ts:4236 `async featureModelChat(`; jobs.ts:4329 `this.ollama.chat(request, signal)`; type import jobs.ts:10 `from "../ollama/client"` |
| C16 (tests) | C4 | Tests drive the server's routes in-process | `import { createServer, setValidToken, type OllamaStateClient } from "./server"` in impossibleChecksRemoved.test.ts:6, impossibleChecksRemovedRoutes.test.ts:6, scenarioReviewProvableRule.test.ts:5, featureCheckReviewSendBack.test.ts:6; `fetch(\`http://127.0.0.1:${server.port}${path}\`)` and `get(path)` in impossibleChecksRemovedRoutes.test.ts:121-122 |
| C16 (tests) | C7 | Stubbed model standing in for C7 (test tooling, not in change set) | `import { OllamaClient } from "../ollama/client"` and `import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama"` in impossibleChecksRemovedRoutes.test.ts:11-12 (same pattern in featureCheckReviewSendBack.test.ts:12-13) |

No edge from C16 to any other component was observed in the change set. No phone component (C1, C2) edge was observed: `removed_checks_note` and `removed_checks` do not appear under shared/ or mobile/src.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked (git status --porcelain) document at the repository root. Not a system component, not in the commit range; file mtime 24 Oct, before this milestone's work. |
| reports/Model roles and upgrade options.md | Untracked (git status --porcelain) document at the repository root. Not a system component, not in the commit range; file mtime 24 Oct. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked (git status --porcelain) research note directory. Not a system component, not in the commit range. |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Same as above. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Same as above. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Same as above. |

Excluded by rule: `.harness/` (including the untracked `.harness/evidence/M63zn-review.log` and `.harness/evidence/M63zn-review2.log`).

Count: 12 files in the change set (6 committed under the diff, 6 untracked); 6 attributed to C16; 6 unmapped.

## Claim vs Observation

- C4 is claimed in the Architecture field. The change set has no non-test file under `server/src/http/`; the C4 files that exist are the four test files, which are attributed to C16. C4 appears only as the target of the tests' route calls.
- C7 is claimed in the Architecture field. The change set has no file under `server/src/ollama/`. C7 appears as the target of the unchanged review call path and of test stubs.
- The owner-OK'd test edits in scenarioReviewProvableRule.test.ts and featureCheckReviewSendBack.test.ts go beyond assertion lines in the diff: the wait call changes from `jobWaiting`/`waitProposals` to `waitFor(... "stuck")` (scenarioReviewProvableRule.test.ts:110, 128-129; featureCheckReviewSendBack.test.ts:253-256), and the trailing `POST /v1/jobs/{id}/cancel` assertion in featureCheckReviewSendBack.test.ts is removed. The milestone's Evidence records this as flagged for review.
