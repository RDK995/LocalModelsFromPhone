# As Built — M63zzzzo

Baseline: c63190359eeada4e848187b473c67fcc8fa628c4
Change source: git diff c63190359eeada4e848187b473c67fcc8fa628c4 HEAD (committed: 8 files, commits f0c55bc0..17fdc21c) plus `git status --porcelain` (uncommitted: 36 entries, see Unmapped Files and Components Observed)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (server/scripts/, not claimed)"]
  C16 -->|"test only: imports createServer from ./server"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (red-stage content checks, red-test corrections, job test corpus) | 35: committed `server/src/jobs/jobs.ts`, `redContent.ts`, `redMissingImport.ts` (new), `redMissingImport.test.ts` (new), `redTestShape.ts`, `taskRedGreen.ts`; committed `server/src/http/jobsRedMissingImport.test.ts` (new); committed `server/fixtures/red-tests/labels.json`; uncommitted fixtures `server/fixtures/red-tests/tests/*.json` (11) and `server/fixtures/plan-replies/replies/*.json` (16) | Yes (Architecture field). Note: the `## Components` list in architecture.md stops at C15; C16 is defined in decision record D-M36-1 with Location `server/src/jobs/`. |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1) | 1: uncommitted `server/scripts/e2e-runner-package.test.ts` (header cites M63zx) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test-only: the job-API test drives the server's routes in-process | `server/src/http/jobsRedMissingImport.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn:
- `server/src/jobs/redMissingImport.ts`, `taskRedGreen.ts`, `jobs.ts` import only other C16 files (`./projectPath`, `./redTestShape`, `./taskGuards`, `./redMissingImport`). Intra-component, not drawn.
- `server/src/jobs/jobs.ts` imports `../generations/manager` (C6) and `../ollama/client` (C7) (lines 9-10). These lines pre-date this milestone and are not in its diff, so no edge is drawn for them.
- `server/scripts/e2e-runner-package.test.ts` runs a stub server on a loopback port and contacts no C16 route or other component by import.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (uncommitted, 0 bytes) | Empty file with no content; name does not match any agreed component file. Nothing to attribute. |
| `reports/M51 series audit.md` (uncommitted) | Report document outside `server/` and `mobile/`; not system code and not in any component's Location. |
| `reports/Model roles and upgrade options.md` (uncommitted) | Report document outside any component Location. |
| `reports/linkedin-graphic-src/` (uncommitted) | Marketing graphic source outside any component Location. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (uncommitted) | Media outputs outside any component Location. |
| `research_notes/Model roles and upgrade options/` (uncommitted) | Research notes outside any component Location. |

## Claim vs Observation

- `C9` is observed (uncommitted `server/scripts/e2e-runner-package.test.ts`) and is not in the Architecture field for M63zzzzo.
- `C16` is claimed and observed. It is not in the agreed `## Components` list in architecture.md (which ends at C15); its definition is in decision record D-M36-1. Recorded as stated, no judgement made.
- Uncommitted work at HEAD: 27 fixture files under `server/fixtures/` (C16) and 1 test file (C9) are untracked; `git status --porcelain` lists them, the milestone's commits do not contain them.
