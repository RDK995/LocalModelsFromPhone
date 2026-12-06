# As Built — M63zzzzzzn

Baseline: 8d3287698d4ad586b91f5e0c2ec80f287a6728b2
Change source: git diff 8d3287698d4ad586b91f5e0c2ec80f287a6728b2 HEAD (committed, 4 files, excluding `.harness/`), plus `git status --porcelain` (uncommitted, 104 entries outside `.harness/`). HEAD at record time: dc5600c9.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9["C9 — Mac ops tooling (uncommitted test file only)"]
  NEW1["NEW-replay-fixtures (unplanned, uncommitted)"]
  C16 -->|"test imports createServer, setValidToken from ./server"| C4
```

Notes on the diagram:
- C16 → C16 links (`jobs.ts` importing `redRules.ts`, `jobs.ts` calling `guardAndCommit` → `taskGuards.ts`) are internal to C16 and are not drawn as boundary crossings.
- C9 and NEW-replay-fixtures have no cross-component edge in the observed files.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/redRules.ts` (M), `server/src/jobs/redRules.test.ts` (M), `server/src/http/jobsRedAlreadyDoneSharedLock.test.ts` (A; tests C16 behaviour, lives in C4's folder) | Yes (milestone Architecture field: C16) |
| C9 | Mac ops tooling (`server/scripts/`, context role per D-M63zi-1 / D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, `??`) | No |
| NEW-replay-fixtures | Recorded planning and red-test model replies stored as test fixtures (inferred from path names; file contents not read) | `server/fixtures/plan-replies/replies/*.json` (58 untracked), `server/fixtures/red-tests/tests/*.json` (37 untracked) | No |

Note: `C16` has no entry under `## Components` in `.harness/architecture.md` (that section lists C1 to C15). C16 is defined in the decision record D-M36-1 (architecture.md, around line 668).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test file `server/src/http/jobsRedAlreadyDoneSharedLock.test.ts`) | C4 (`server/src/http/server.ts`) | Test imports `createServer`, `setValidToken` and drives the job routes over HTTP via `fetch` | Line 5 of the test: `import { createServer, setValidToken, type OllamaStateClient } from "./server";`. The model connection is a test double passed in as `ollama: fakeOllama`, so no edge to C7 is drawn. |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Report document; no agreed component owns reports, and no component's responsibility was found in it. |
| `reports/Model roles and upgrade options.md` (untracked) | Same as above. |
| `reports/linkedin-graphic-src/` (untracked directory: `anim.js`, `capture.ts`, `gen4.py`, others) | Graphic-generation source for a LinkedIn asset; no agreed component covers it. Only the first three entries were listed. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked) | Binary media output; no agreed component covers it. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes; no agreed component covers them. |
| `server/src/jobs/orkerTurn.ts` (untracked) | Zero bytes. The file name matches no component's responsibility and it has no content to attribute. |

## Claim vs Observation

- Claimed C16: present in the committed diff (`jobs.ts`, `redRules.ts`, `redRules.test.ts`, and the new HTTP-folder test). Observed.
- Observed but not claimed: C9 (uncommitted `server/scripts/e2e-runner-package.test.ts`).
- Observed but not claimed: NEW-replay-fixtures (95 uncommitted fixture files under `server/fixtures/`).
- Uncommitted work outside `.harness/` was present at record time: 104 entries in `git status --porcelain` (6 report entries, 1 research-notes directory, 58 plan-reply fixtures, 37 red-test fixtures, 1 C9 test file, 1 empty `orkerTurn.ts`). The milestone's commits do not include them.
- The new HTTP-folder test is attributed to C16 by its responsibility; its location is `server/src/http/`, which is C4's Location in `architecture.md`.
