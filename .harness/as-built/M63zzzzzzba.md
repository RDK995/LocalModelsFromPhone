# As Built — M63zzzzzzba

Baseline: 73f4776e72f79736064f90b93277c7398874ce6c
Change source: git diff 73f4776e72f79736064f90b93277c7398874ce6c HEAD (branch m63zzzzzzba-screen-kit-planning-knows; commits cc98dfa1, 9fb50755, 0a55514e, 223ad2fc)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C9["C9 — Mac ops tooling (context)"]
  C4 -->|"feature routes called by tests: /v1/features, /v1/features/{id}/answers, /v1/features/{id}/plan/approve (createServer import)"| C16
  C4 -->|"test constructs ModelManager"| C5
  C4 -->|"test constructs GenerationManager"| C6
  C4 -->|"test constructs OllamaClient; stub Ollama"| C7
  C4 -->|"test imports fake-ollama (test tooling)"| C9
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/featureQuestions.ts (M), server/src/jobs/featureCommentary.ts (M), server/src/jobs/featureStore.ts (M), server/src/jobs/jobs.ts (M), server/src/jobs/screenKit.ts (M), server/src/jobs/screenKitLay.ts (M), server/src/jobs/featureCommentaryScreenKit.test.ts (A), server/src/jobs/screenKitContext.test.ts (A), server/src/jobs/screenKitQuestions.test.ts (A) | Yes (Architecture field) |
| C4 | Server HTTP layer | server/src/http/featureScreenKitPlanning.test.ts (A), server/src/http/featureScreenKitQuestions.test.ts (A). No C4 production file changed. | Yes (Architecture field) |

C5, C6, C7 and C9 appear only as context (pre-existing components whose modules the C4 test files import). They are not observed as changed by this milestone and were not part of the Architecture field.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Feature routes exercised over `createServer`; test also constructs C16 stores and helpers | server/src/http/featureScreenKitQuestions.test.ts:5-8 (imports `createServer` from ./server, `createProject`, `FeatureStore`); route strings at :90, :102, :120, :155 (`/v1/features`, `/v1/features/${id}/answers`). server/src/http/featureScreenKitPlanning.test.ts:6-11 (imports `JobStore`, `FeatureStore`, `appendProject`, `SCREEN_KIT_CONTEXT_LINE` from ../jobs/screenKitLay); route strings at :165-172 (`/v1/features`, `/v1/features/${id}/plan/approve`, `/v1/jobs/${jobId}`) |
| C4 (tests) | C5 | Test constructs the model manager | server/src/http/featureScreenKitQuestions.test.ts:9 (`import { ModelManager } from "../models/manager"`); server/src/http/featureScreenKitPlanning.test.ts:13 |
| C4 (tests) | C6 | Test constructs the generation manager | server/src/http/featureScreenKitQuestions.test.ts:8 (`import { GenerationManager } from "../generations/manager"`); server/src/http/featureScreenKitPlanning.test.ts:12 |
| C4 (tests) | C7 | Test constructs the Ollama client; fake Ollama stands in for the model | server/src/http/featureScreenKitQuestions.test.ts:10 (`import { OllamaClient } from "../ollama/client"`); server/src/http/featureScreenKitPlanning.test.ts:14 |
| C4 (tests) | C9 (context) | Test imports the fake Ollama test tooling in server/scripts | server/src/http/featureScreenKitQuestions.test.ts:11; server/src/http/featureScreenKitPlanning.test.ts:15 (`import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama"`) |

Edges inside C16 (for example featureQuestions.ts importing ./screenKit at server/src/jobs/featureQuestions.ts:12, and jobs.ts importing ./screenKitLay) stay within one component and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked, zero bytes, mtime 2026-11-10, not in any commit of this milestone. Excluded per caller instruction (pre-existing uncommitted file). Name does not match any agreed responsibility. |
| server/scripts/e2e-runner-package.test.ts | Untracked (git status), not in the committed change set. Excluded per caller instruction (pre-existing uncommitted/untracked). Would fall under C9 test tooling if it were part of this milestone. |
| server/fixtures/plan-replies/replies/*.json (about 40 files, 2026-11-11 to 2026-11-15) and server/fixtures/red-tests/tests/*.json (about 20 files) | Untracked fixture captures from earlier e2e runs, not in this milestone's commits. Excluded per caller instruction. |
| reports/ (M51 series audit.md, Model roles and upgrade options.md, linkedin-graphic-src/, linkedin-self-fixing-loop.gif/.mp4/.png), research_notes/Model roles and upgrade options/ | Untracked reports and notes outside the system's source tree. Excluded per caller instruction; no component responsibility. |

The `.harness/` tree is excluded throughout, as the record rules require.

## Claim vs Observation

- C4 is claimed in the Architecture field. The diff holds no C4 production file; C4 is present only as two new test files under server/src/http/ (featureScreenKitPlanning.test.ts, featureScreenKitQuestions.test.ts).
- C16 is claimed and observed (production changes in server/src/jobs/ plus three new test files there).
- Observed components not claimed: none.
