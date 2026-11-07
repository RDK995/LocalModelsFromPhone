# As Built — M63zzb

Baseline: f66d306d58cd82effa17b64c31b403ca0590b691
Change source: git diff f66d306d58cd82effa17b64c31b403ca0590b691 HEAD, plus git status --porcelain (uncommitted files outside .harness/ included). Branch m63zzb-markup-checks-ordinary-forms.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (test-tooling role, D-M63zi-1)"]
  C4["C4 — Server HTTP layer (context, unchanged)"]
  C7["C7 — Ollama client (context, unchanged)"]
  C16 -->|"test imports createServer and drives the step-definition review through it"| C4
  C16 -->|"ollama.chat(request) carrying the step-definition writer and review prompts"| C7
```

C9 is observed in the change set but has no edge to another component in this milestone. Its test imports `./e2e-runner` (same component, pre-existing, unchanged) and starts its own stub HTTP server on 127.0.0.1, not C4.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (review instruction reason 5, +4/-1); `server/src/jobs/reviewExamples.ts` (example 3 bad step definition marked fail); `server/src/jobs/stepDefinitions.ts` (writer instruction on markup Then checks); `server/src/http/jobsStepDefinitionReview.test.ts` (two new tests, M63zzb-AC1 and AC2; filed under C4's folder, tests C16) | Yes |
| C9 | Mac ops tooling (test-tooling role) | `server/scripts/e2e-runner-package.test.ts` (untracked; header names M63zx / FR144 / AC142, not M63zzb) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test drives the job step-definition review through the server's `createServer` (context, not changed) | `server/src/http/jobsStepDefinitionReview.test.ts` line 5: `import { createServer, setValidToken, ... } from "./server";` |
| C16 | C7 | Step-definition writer and review requests sent to the Ollama client (context, not changed) | `server/src/jobs/jobs.ts` lines 4343 and 4357: `this.ollama.chat(request)` / `this.ollama.chat(request, signal)`; `server/src/jobs/stepDefinitions.ts` line 10: `import type { OllamaChatRequest } from "../ollama/client";` |

No new edge was introduced by this milestone's diff. The diff changes prompt and instruction text only (string contents in `jobs.ts`, `stepDefinitions.ts`, `reviewExamples.ts`) and adds no import, call, spawn or route.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked, at repository root. A written audit document; no agreed component holds it and the milestone's code does not reference it. Modified date Oct 24, before the milestone's commits. |
| `reports/Model roles and upgrade options.md` | Untracked, at repository root. A written report; no agreed component holds it and the milestone's code does not reference it. Modified date Oct 24, before the milestone's commits. |
| `research_notes/Model roles and upgrade options/` | Untracked directory of research notes at repository root. No agreed component holds it and the milestone's code does not reference it. Modified date Oct 24, before the milestone's commits. |

## Claim vs Observation

- Claimed `C16`: present in the diff (four committed files under `server/src/jobs/` and `server/src/http/`).
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`): not in the Architecture field of this milestone. The file is uncommitted (`??` in git status) and its header refers to M63zx / FR144 / AC142, not M63zzb.
- Observed `C16` test file sits at `server/src/http/jobsStepDefinitionReview.test.ts`, outside C16's stated Location (`server/src/jobs/`). Recorded as a location fact only.
