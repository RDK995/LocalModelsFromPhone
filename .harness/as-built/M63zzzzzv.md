# As Built — M63zzzzzv

Baseline: e69dbeefff9d16d281aead5f4b746846815885af
Change source: git diff e69dbeefff9d16d281aead5f4b746846815885af HEAD (committed range, 0bc99d41), plus git status --porcelain for uncommitted work. `.harness/` excluded throughout.

Files in the change set: 96 (8 committed, 88 uncommitted). Attributed: 81 of 96. Unmapped: 15.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  NEW1["NEW-e2e-runner (unplanned, uncommitted)"]
  C16 -->|"test imports createServer and sends HTTP requests to /v1/jobs routes (test only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (location `server/src/jobs/`, per D-M36-1; not listed in the `## Components` section, which holds C1–C15) | Committed (8): `server/src/jobs/jobs.ts` (M), `server/src/jobs/taskPlanDerive.ts` (M), `server/src/jobs/taskPlanFillTestFile.ts` (M), `server/src/jobs/planNoTestFileStop.ts` (A), `server/src/jobs/planNoTestFileStop.test.ts` (A), `server/src/jobs/planReplayOt6gs3.test.ts` (A), `server/src/jobs/taskPlanDeriveOwnTestInFiles.test.ts` (A), `server/src/http/jobsPlanOwnTestInFiles.test.ts` (A, C16 test located under C4's folder). Uncommitted (72): replay fixtures under `server/fixtures/plan-replies/replies/` and `server/fixtures/red-tests/tests/`, read by C16 tests (e.g. `server/src/jobs/gateCorpus.test.ts`, `server/src/jobs/redReplayCertain.test.ts`). | Yes |
| NEW-e2e-runner | E2E runner tests (provisional; a test of the e2e feature runner's package-request answering) | `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked). Imports `./e2e-runner` (`server/scripts/e2e-runner.ts`). | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 | Test-only: C16 test exercises C4's server and its job routes | `server/src/http/jobsPlanOwnTestInFiles.test.ts` line 5 `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; lines 56–57 `fetch(\`http://127.0.0.1:${server.port}${path}\`, ...)`; route strings `"/v1/jobs"`, `` `/v1/jobs/${id}` ``, `` `/v1/jobs/${job.id}/approve` `` |

Within-component imports (for example `server/src/jobs/jobs.ts` line 7 importing `./planNoTestFileStop`, and `server/src/jobs/taskPlanDerive.ts` line 11 importing `./taskPlanFillTestFile`) are not drawn: both ends are C16.

No edge observed from `NEW-e2e-runner` to any other component in the change set. Its only import is `./e2e-runner` (its own folder).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Uncommitted and 0 bytes. The name looks like a truncated filename. No content, so no responsibility to attribute. |
| `reports/M51 series audit.md` | Uncommitted document. Outside the server, mobile and search code, and no agreed component holds a report responsibility. |
| `reports/Model roles and upgrade options.md` | Uncommitted document. Same reason as above. |
| `reports/linkedin-graphic-src/anim.js` | Uncommitted graphic source. Not a system component. |
| `reports/linkedin-graphic-src/capture.ts` | Uncommitted graphic source. Not a system component. |
| `reports/linkedin-graphic-src/gen4.py` | Uncommitted graphic source. Not a system component. |
| `reports/linkedin-graphic-src/gen5.py` | Uncommitted graphic source. Not a system component. |
| `reports/linkedin-graphic-src/self-fixing-loop.html` | Uncommitted graphic source. Not a system component. |
| `reports/linkedin-self-fixing-loop.gif` | Uncommitted media. Not a system component. |
| `reports/linkedin-self-fixing-loop.mp4` | Uncommitted media. Not a system component. |
| `reports/linkedin-self-fixing-loop.png` | Uncommitted media. Not a system component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Uncommitted research note. Not a system component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Uncommitted research note. Not a system component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Uncommitted research note. Not a system component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Uncommitted research note. Not a system component. |

## Claim vs Observation

- The Architecture field claims C16. The diff contains C16 (committed `server/src/jobs/` files). Claimed and observed.
- NEW-e2e-runner is observed (`server/scripts/e2e-runner-package.test.ts`, uncommitted) and is not claimed.
- C16 is not in the `## Components` section of `architecture.md` (C1–C15 only). It is agreed through decision D-M36-1 (location `server/src/jobs/`). Recorded as a fact, not as a mismatch.
- One C16 test file (`server/src/http/jobsPlanOwnTestInFiles.test.ts`) sits in C4's folder. Its location is outside D-M36-1's stated location for C16.
- Mismatches: 1 (NEW-e2e-runner observed, not claimed).
