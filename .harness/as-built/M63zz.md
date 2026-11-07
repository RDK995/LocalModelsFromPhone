# As Built — M63zz

Baseline: a4204e485d4ef655a18e304bc75fd554a3bf7aa1
Change source: git diff a4204e485d4ef655a18e304bc75fd554a3bf7aa1 HEAD (committed range, branch m63zz-slash-step-matching, HEAD 67f7d35b), plus `git status --porcelain` outside `.harness/` (uncommitted entries listed below)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling"]
  C4 -->|"jobsRedGate.test.ts imports ../jobs/createProject and ../jobs/stepDefinitions"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/stepDefinitions.ts` (M), `server/src/jobs/stepDefinitions.test.ts` (M), `server/src/http/jobsRedGate.test.ts` (M, test file in C4's folder that exercises C16 through `createServer`) | Yes |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed; header cites M63zx) | No |

Note on C4: it appears in the diagram as context only. The one edge involving it comes from a test file located under C4's path (`server/src/http/`), which was changed in this milestone. C4's own production files were not changed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (test file `server/src/http/jobsRedGate.test.ts`) | C16 | Test imports of C16 modules: `createProject` and `LITERAL_SLASH_HINT` (from `stepDefinitions`); the test also drives C16 through `createServer` from `./server` | `server/src/http/jobsRedGate.test.ts` lines 7–8: `import { createProject } from "../jobs/createProject";` and `import { LITERAL_SLASH_HINT } from "../jobs/stepDefinitions";` |

No production edge is added or changed in this milestone. Within C16, `jobs.ts` imports `writtenSlashOnly` and `LITERAL_SLASH_HINT` from `./stepDefinitions` (same component, no boundary crossing). `stepDefinitions.ts` imports `./scenarios`, `./jobModel`, `./redGate` and `./jobStore` (all C16, unchanged in this diff). The existing type imports of C6 (`../generations/manager`) and C7 (`../ollama/client`) in `jobs.ts` and `stepDefinitions.ts` are untouched by this diff, so they are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Markdown report outside `server/` and `mobile/`; no agreed component covers `reports/`, and its content is not part of the M63zz code change. |
| `reports/Model roles and upgrade options.md` (untracked) | Same as above. |
| `research_notes/Model roles and upgrade options/` (untracked directory, contents not enumerated) | Research notes directory; no agreed component covers `research_notes/`. |

## Claim vs Observation

- Claimed `C16`: observed in the diff (`server/src/jobs/`, plus its test files). C16 has no entry under `## Components` in `.harness/architecture.md` (that section ends at C15). Its agreed definition is in decision records D-M36-1, D-M53-1 and later, which place it at `server/src/jobs/`. The attribution above uses that location.
- Observed `C9` (not claimed): `server/scripts/e2e-runner-package.test.ts` is uncommitted and sits in the milestone's working tree. Its header says M63zx / FR144 / AC142. Attributed to C9 because D-M63zi-1 assigns `server/scripts/` test tooling to the C9 role.
- Uncommitted files outside `.harness/` (the e2e test above and the three unmapped entries) are present in `git status --porcelain` at the time of recording, although the milestone's commits are the committed range only.
