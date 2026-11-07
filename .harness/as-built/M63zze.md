# As Built — M63zze

Baseline: ab70fd052853c400212b9a078cba6f6bafba17e3
Change source: git diff ab70fd052853c400212b9a078cba6f6bafba17e3 HEAD (committed range, `.harness/` excluded), plus `git status --porcelain` (uncommitted entries, `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test harness: createServer, setValidToken (jobsRedGate tests; import pre-existing)"| C4
  C16 -->|"type-only import OllamaChatRequest (stepDefinitions.ts line 10; pre-existing, unchanged)"| C7
```

Note: `stepDefinitions.ts` importing `./stepOutlines` (line 14) is inside C16 and is not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/stepOutlines.ts` (A), `server/src/jobs/stepOutlines.test.ts` (A), `server/src/jobs/stepDefinitions.ts` (M), `server/src/jobs/stepDefinitions.test.ts` (M), `server/src/http/jobsRedGate.test.ts` (M, tests of C16's step-definitions stage through the job API), `server/src/http/jobsRedGatePython.test.ts` (M, same) | Yes — Architecture field names C16. C16 has no entry under `## Components` (that section ends at C15); it is defined by decision D-M36-1 (`.harness/architecture.md` line 668). |
| C4 | Server HTTP layer | not changed by this milestone (context only; see Edges) | Not claimed |
| C7 | Ollama client | not changed by this milestone (context only; see Edges) | Not claimed |

No `NEW-*` component was observed. The outline builder (`stepOutlines.ts`) and the step-definitions changes both sit within the existing C16 step-definitions responsibility, which already existed at baseline (`stepDefinitions.ts`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`stepDefinitions.ts`) | C16 (`stepOutlines.ts`) | Intra-component import; not a boundary crossing, not drawn | `server/src/jobs/stepDefinitions.ts` line 14: `import { effectiveKeyword, stepOutline, stepOutlines } from "./stepOutlines";` (added by this milestone) |
| C16 (`stepOutlines.ts`) | C16 (`scenarios.ts`) | Intra-component type import; not drawn | `server/src/jobs/stepOutlines.ts` line 1: `import type { PlainStep } from "./scenarios";` |
| C16 (`jobsRedGate.test.ts`, `jobsRedGatePython.test.ts`) | C4 (`server/src/http/server.ts`) | Test harness calls `createServer`, `setValidToken` (context; import line pre-existing, this milestone only added `STEP_OUTLINES_INTRO` to the C16 import) | `server/src/http/jobsRedGate.test.ts` line 6; `server/src/http/jobsRedGatePython.test.ts` line 6 |
| C16 (`stepDefinitions.ts`) | C7 (`server/src/ollama/client`) | Type-only import `OllamaChatRequest` (context; present at baseline, not changed by this milestone) | `server/src/jobs/stepDefinitions.ts` line 10; same line exists in baseline `ab70fd05` |

New cross-component edges added by this milestone: 0. Pre-existing cross-component edges shown as context: 2.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked, working tree) | Not in the committed M63zze range. Its header names M63zx / FR144 / AC142 (the e2e runner's package-request answers), a prior milestone's work. No agreed component id describes the e2e test runner under `server/scripts/`, and it is not committed. Not attributed. |
| `reports/M51 series audit.md` (untracked, working tree) | Untracked report file outside `server/` and `.harness/`; no link to M63zze found in its name. Not attributed. |
| `reports/Model roles and upgrade options.md` (untracked, working tree) | Untracked report file outside `server/` and `.harness/`; no link to M63zze found in its name. Not attributed. |
| `research_notes/Model roles and upgrade options/` (untracked directory, working tree) | Untracked research notes directory; contents not opened; no link to M63zze found in its name. Not attributed. |

Uncommitted entries are listed here only because `git status --porcelain` shows them; none of them is part of the committed M63zze change set.

## Claim vs Observation

- C16 is claimed and observed. The Architecture field names C16, which has no entry under `## Components` (that section stops at C15). Its definition is decision D-M36-1 (`.harness/architecture.md` line 668), which describes C16 as jobs and projects under `server/src/jobs/`.
- Claimed components not found in the diff: none.
- Observed components not claimed: none.
- Committed files changed outside `server/src/`: none.
- The milestone's Acceptance Criteria mention removing only two import lines from the existing test files. The committed diff's removed lines in `jobsRedGate.test.ts`, `jobsRedGatePython.test.ts` and `stepDefinitions.test.ts` are the import lines only (`-import { LITERAL_SLASH_HINT }` in `jobsRedGate.test.ts`; the long `import { ... } from "./stepDefinitions"` line in `stepDefinitions.test.ts`). No removed or changed `expect` line was found in those three files.
