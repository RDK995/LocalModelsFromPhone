# As Built — M63zzzzzzl

Baseline: 369edc7ab19c861813b976a72b00e26baf7221c2
Change source: git diff 369edc7ab19c861813b976a72b00e26baf7221c2 HEAD (10 committed files, HEAD 2e8d814a) plus git status --porcelain (111 untracked files outside `.harness/`, none modified)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C9["C9 — Mac ops tooling, test tooling (not claimed; untracked file only)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test files import createServer and fetch /v1/jobs routes"| C4
  C16 -->|"jobs.ts imports type OllamaChatClient (unchanged line 13)"| C6
  C16 -->|"jobs.ts imports types OllamaChatRequest, OllamaChatResponse (unchanged line 14)"| C7
```

Intra-component edges inside C16 are not drawn (component level): `jobs.ts` imports `./taskQuestionOptions` (line 10) and `./redTestIds` (line 48); `knownRepairs.ts` imports `./redRules`.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/knownRepairs.ts` (M), `server/src/jobs/redRules.ts` (M), `server/src/jobs/redTestIds.ts` (A), `server/src/jobs/redTestIds.test.ts` (A), `server/src/jobs/redContainerTextRole.test.ts` (A), `server/src/jobs/taskQuestionOptions.ts` (A), `server/src/http/jobsContainerTextTurnCap.test.ts` (A, sits in C4's folder, tests C16 job behaviour), `server/src/http/jobsRedTestIdClash.test.ts` (A, same), `server/src/http/jobsTaskQuestionOptions.test.ts` (A, same) | Yes |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1 / D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in the commit range) | No |
| C4 | Server HTTP layer (context, not changed) | — | No (context only) |
| C6 | Generation manager (context, not changed) | — | No (context only) |
| C7 | Ollama client (context, not changed) | — | No (context only) |

Responsibility notes for C16 files (from file contents): `redTestIds.ts` checks a red test for hard-coded test ids that clash with the approved scenarios (FR249 (4)); `taskQuestionOptions.ts` stores no task-question option that asks for a raised limit or a second split (FR249 (3)); `knownRepairs.ts` and `redRules.ts` add the locked-red-test block widening for an earlier task's protected test (FR249 (1), (2)); `jobs.ts` wires these into the job run.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | In-process `createServer`/`setValidToken` import and HTTP `fetch` to `/v1/jobs` routes on `127.0.0.1` | `server/src/http/jobsContainerTextTurnCap.test.ts:5` (import from `./server`), `:57` (`url(p)` builds `http://127.0.0.1:${server.port}${p}`); same import pattern in `jobsRedTestIdClash.test.ts:5` and `jobsTaskQuestionOptions.test.ts:5` |
| C16 (`jobs.ts`) | C6 (context) | Type-only import of `OllamaChatClient` (existing line, not changed in this milestone's diff) | `server/src/jobs/jobs.ts:13` |
| C16 (`jobs.ts`) | C7 (context) | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` (existing line, not changed in this milestone's diff) | `server/src/jobs/jobs.ts:14` |

Edge count: 3 (boundary crossings). No new edge into C7 or C6 call sites was added by this milestone; the diff's added import lines in `jobs.ts` are only `./taskQuestionOptions` (line 10) and `./redTestIds` (line 48), both inside C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file; the name matches no agreed responsibility and no committed file imports it. Not attributed. |
| `server/fixtures/plan-replies/replies/*.json` (58 untracked files, dated 2026-11-11 to 2026-11-17) | Untracked recorded-reply fixtures produced by e2e loop runs. Not in this milestone's commits; no agreed component names fixture storage. Not attributed. |
| `server/fixtures/red-tests/tests/*.json` (37 untracked files, dated 2026-11-11 to 2026-11-17) | Untracked recorded red-test fixtures produced by e2e loop runs. Not in this milestone's commits. Not attributed. |
| `reports/M51 series audit.md` (untracked) | Report document outside the system build; no component. |
| `reports/Model roles and upgrade options.md` (untracked) | Report document outside the system build; no component. |
| `reports/linkedin-graphic-src/anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html` (untracked) | Graphic-generation source for a report asset; no component. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked) | Binary media assets; no component. |
| `research_notes/Model roles and upgrade options/*.md` (4 untracked files) | Research notes; no component. |

Total: 121 files in the change set (10 committed, 111 untracked). Attributed: 11 (10 committed to C16, 1 untracked to C9). Unmapped: 110.

## Claim vs Observation

- Claimed `C16`: observed. All 10 committed files constitute C16 responsibilities (job engine red-stage rules, task-question option rules, and their tests). Nothing claimed was absent from the diff.
- Observed but not claimed: `C9` (Mac ops tooling / test tooling), via the untracked file `server/scripts/e2e-runner-package.test.ts`. This file is not in the commit range `369edc7a..2e8d814a`; its header cites M63zx / FR144, and its modification time is 2026-11-07.
- Context only, no claim and no change in this milestone: C4, C6, C7 (crossed by existing or test code).
- Claim mismatches: 1 (C9 observed, not claimed).
