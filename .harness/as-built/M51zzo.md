# As Built — M51zzo

Baseline: a4072b9
Change source: git diff a4072b9 HEAD

Scope: `git diff --name-status a4072b9 HEAD -- . ':(exclude).harness'` gives 3 files (1 added, 2 modified), 258 insertions, 1 deletion. `git status --porcelain` shows only untracked `.harness/evidence/M51zzi/try{1,3,4}/.watch-seen.json` files, which are outside the change set (harness record) and are not counted.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test imports createServer and runs POST/GET job routes in-process"| C4
```

Note: the edge C16 → C4 is a test-only import (`server/src/http/jobsLintRuleShown.test.ts`). No production code in this milestone's diff crosses a component boundary; `trimFailureOutput` is called by other files inside `server/src/jobs/` (C16 internally), which is not a boundary crossing.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/trimOutput.ts` (modified), `server/src/jobs/trimOutput.test.ts` (modified), `server/src/http/jobsLintRuleShown.test.ts` (added) | Yes (`Claimed Components`: "C16 (jobs and projects, D-M36-1)") |

Id note: `C16` is defined in the architecture's decision `D-M36-1` (`.harness/architecture.md` line ~668), not in the `## Components` section, which lists C1–C15. It is recorded here under the id the claim and the decision both use.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsLintRuleShown.test.ts`) | C4 (`server/src/http/server.ts`) | In-process import of `createServer` and `setValidToken`; test starts the server with a fake Ollama client and drives the job routes | `server/src/http/jobsLintRuleShown.test.ts` line 4: `import { createServer, setValidToken, type OllamaStateClient } from "./server";`, line 55: `createServer({ ollama: fakeOllama, ... jobs: {...} })` |

Not drawn: no edge to C7 (Ollama client). The test's `fakeOllama` is injected through `createServer`'s `ollama` option, not by importing `server/src/ollama/`. The test also imports `../jobs/createProject` and `../jobs/jobModel` (both C16, so not edges).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed `C16` is present in the diff: observed (all three files attributed to C16 by content: trimmed failure output in the job worker path, its unit tests, and an API test of job routes).
- Observed components not claimed: none.
- Observed edges not claimed by the architecture: the test-only import C16 → C4 is not stated as an edge in the architecture; it is an in-test import, not a runtime edge.
- Structural note (not a verdict): the new API test lives under `server/src/http/` (C4's Location) but its subject is C16's job behaviour.
