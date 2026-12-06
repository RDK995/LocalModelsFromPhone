# As Built — M51zzs

Baseline: 59fc5bb02572bb7e063d28e4de8415ab86eb10fb
Change source: git diff 59fc5bb HEAD (branch m51zzs-library-step-pattern-request)

Working tree at record time (`git status --porcelain`, excluding `.harness/` not needed): only untracked items outside the change set — `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`. No uncommitted change to any file in the milestone's change set.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"type import OllamaChatClient from generations/manager (jobs.ts:9)"| C6
  C16 -->|"type import OllamaChatRequest / OllamaChatResponse from ollama/client (jobs.ts:10)"| C7
  C16 -->|"test imports createServer and drives /v1/jobs routes over fetch (test-only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | server/src/jobs/jobs.ts (M); server/src/jobs/jobStore.ts (M); server/src/jobs/libraryStepReplacement.ts (M); server/src/jobs/libraryStepReplacement.test.ts (M); server/src/http/jobsLibraryStepRequest.test.ts (M, test of C16 job route); server/src/http/jobsLibraryStepPattern.test.ts (A, test of C16 job route); server/src/http/jobsLibraryStepPatternReplay05.test.ts (A, test of C16 job route) | Yes — claimed as "C16 (jobs and projects, D-M36-1)" |

Notes on C16 attribution: three of the seven changed files are test files located under `server/src/http/` (the C4 location), but their subject is the C16 job library-step request route and they exercise C16 behaviour. They are attributed to C16 by responsibility, not by path.

Context components (not changed in this milestone, touched only as edges): C4, C6, C7.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type-only import of the chat client interface; job model calls go through an injected `OllamaChatClient` | `server/src/jobs/jobs.ts:9`: `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Type-only import of Ollama chat request and response shapes | `server/src/jobs/jobs.ts:10`: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 | C4 | Test-only: job route tests create the server and call `/v1/jobs/...` over HTTP (`library-step/refuse`, `answers`, `approve`, `stop`) | `server/src/http/jobsLibraryStepPattern.test.ts:5` (`import { createServer, ... } from "./server"`) and fetch helper at line 41; `server/src/http/jobsLibraryStepPatternReplay05.test.ts:5` and line 37 |

Not drawn: no non-test source file in the change set imports or calls C4, C6 or C7 at runtime beyond the type imports above. The replay test's reading of `.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json` (`server/src/http/jobsLibraryStepPatternReplay05.test.ts:63`) is a read of the harness's own record, not a system component, so it is not drawn as an edge.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All seven changed files attributed to C16. |

## Claim vs Observation

- Claimed `C16 (jobs and projects, D-M36-1)`: the diff contains C16 files (jobs.ts, jobStore.ts, libraryStepReplacement.ts and their tests). Claim matches observation by responsibility.
- Observed-but-not-declared in the architecture document: `C16` does not appear in the `## Components` section of `.harness/architecture.md` (that section lists C1–C15). It is defined only in decision `D-M36-1` (`.harness/architecture.md:668`). Recorded as a fact about the document, not a verdict.
- No mismatch in components observed versus claimed: only C16 was observed as changed; no other component was claimed or observed.
- Edge note: D-M36-1 states C16 depends on C7 and C11 "in later milestones". In this milestone the only C16→C7 link is a type-only import; no C11 (Ollama runtime) edge is in the diff. Recorded as observed, not graded.
