# As Built — M63zzzzzzk

Baseline: cc479017b5d63279a7f6a22ac6a7a1e19e8966b8
Change source: git diff cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 HEAD (committed range, `.harness/` excluded), plus `git status --porcelain` for uncommitted work

Committed change set: 7 files (3 added, 4 modified), 404 insertions, 8 deletions in `server/src/jobs/` and `server/src/http/`. No tracked source file has uncommitted modifications. Untracked files outside `.harness/` are listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (feature-model call limits, FR248)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  C4["C4 — Server HTTP layer (context, test only)"]
  C16 -->|"chat request with num_predict and time-limit abort signal (jobs.ts:7136, 7150)"| C7
  C16 -->|"test imports createServer and posts /v1/features (featureCallLimit.test.ts in http)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/featureCallLimit.ts` (added), `server/src/jobs/featureCallLimit.test.ts` (added), `server/src/http/featureCallLimit.test.ts` (added, test file in C4's folder that exercises C16 through C4's routes), `server/src/jobs/featurePlan.ts` (modified), `server/src/jobs/featureQuestions.ts` (modified), `server/src/jobs/jobs.ts` (modified), `server/src/jobs/jobModel.ts` (modified) | Yes (milestone Architecture field: C16) |
| C7 | Ollama client (context only) | none changed (`server/src/ollama/client.ts` is called, not modified) | Not claimed; not changed by this milestone, crossed by it |
| C4 | Server HTTP layer (context only) | none changed (`server/src/http/featureCallLimit.test.ts` is attributed to C16) | Not claimed; not changed by this milestone, reached by its test only |

No NEW-* component was observed. `featureCallLimit.ts` (the FR248 limit constants and `FeatureCallLimitError`) is attributed to C16 because it sits in C16's location and implements part of C16's feature-model call path.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Feature-model chat request carrying `num_predict: FEATURE_NUM_PREDICT` (16384) and a time-limit `AbortSignal`; the call is awaited and its reply is read as a stream | `server/src/jobs/jobs.ts` featureModelChat builds `OllamaChatRequest` with `options: { num_ctx, num_predict: FEATURE_NUM_PREDICT }` and passes `{ signal: AbortSignal.timeout(wallMs), wallMs }` into `chatLogged`; `chatLogged` calls `this.ollama.chat(request)` (jobs.ts:7136) and `this.ollama.chat(request, signal)` (jobs.ts:7150). `OllamaChatRequest` type imported from `../ollama/client` (jobs.ts:13). `this.ollama` is typed `OllamaChatClient` from `../generations/manager` (jobs.ts:12, 1002) — a type-only import from the C6 file. |
| C16 | C4 (test only) | `createServer` import and `POST /v1/features` route calls from a C16 test | `server/src/http/featureCallLimit.test.ts` line 6 (`import { createServer, ... } from "./server"`), line 84 (`createServer({`), line 123 (`post("/v1/features", ...)`). Not a production edge; no file under `server/src/http/` was changed. |
| C16 (internal) | C16 (internal) | `FeatureCallLimitError` thrown in `chatLogged`, caught and turned into a recorded attempt in `featureQuestions.ts`, `featurePlan.ts` and `runFeatureChecksFixUp` | `server/src/jobs/featurePlan.ts` line 14 and `server/src/jobs/featureQuestions.ts` line 12 import `FeatureCallLimitError` from `./featureCallLimit`; `server/src/jobs/jobs.ts` line 16 imports the constants. Internal to C16; not drawn as a boundary. |

Context edge not drawn: `server/src/http/featureCallLimit.test.ts` line 12 imports `startFakeOllama` from `server/scripts/fake-ollama.ts` (pre-existing, not in the change set; last modified Oct 16). It is a test helper and is not attributed to any component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, mtime Nov 10 20:15. Empty file; no content to attribute. Not part of the committed change set. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, 11,519 bytes, mtime Nov 7 17:20. Its responsibility (e2e runner packaging test) is not a component in the agreed architecture and it is not in the committed change set. Not attributed. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` | Untracked report and media files outside the server and not part of this milestone's diff. Not attributed. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes folder, not part of this milestone's diff. Not attributed. |
| `server/fixtures/plan-replies/replies/*.json` and `server/fixtures/red-tests/tests/*.json` (about 60 files, dated Nov 11 to Nov 17) | Untracked generated fixture captures from earlier build runs. Not part of this milestone's committed diff. Not attributed. |

## Claim vs Observation

- Claimed C16 is present in the diff: the diff contains C16 files (see Components Observed). No claimed component is missing.
- C16 is claimed but has no `### C16` heading in the `## Components` section of `.harness/architecture.md`, which lists C1 to C15 only. Its definition is in decision D-M36-1 (`.harness/architecture.md` line 668, location `server/src/jobs/`). This is an observation about the document, not about the code.
- No NEW-* component observed; none claimed beyond C16.
- No mismatch in edges: the only production edge (C16 to C7) is in the code. C4 is reached only by a test file that is attributed to C16.
