# As Built — M63zzzzzb

Baseline: b47cc4b2b881f3172ad23a109a1a4a1326a6c943
Change source: git diff b47cc4b2b881f3172ad23a109a1a4a1326a6c943 HEAD (tracked files, `.harness/` excluded), plus `git status --porcelain` for uncommitted files outside `.harness/`. HEAD at record time: c7f9cc23.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C6["C6 — Generation manager (context, unchanged)"]
  C7["C7 — Ollama client (context, unchanged)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"type import OllamaChatRequest, OllamaChatResponse (jobs.ts:10)"| C7
```

Internal module imports among the C16 files (for example `jobs.ts` importing `redRules.ts` at lines 37 and 40, and `taskRedGreen.ts` importing `redRules.ts` at line 14) stay inside C16 and are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | Tracked, modified (14): `server/src/jobs/jobs.ts`, `redEditCheck.ts`, `redEndings.ts`, `redEndings.test.ts`, `redLock.ts`, `redMissingImport.ts`, `redMissingImport.test.ts`, `redRootRender.ts`, `redRootRender.test.ts`, `redRules.ts`, `redRules.test.ts`, `redTaskFileImport.ts`, `redUnrenderedProps.ts`, `taskRedGreen.ts`. Untracked test fixtures (23): `server/fixtures/plan-replies/replies/*` (17 files), `server/fixtures/red-tests/tests/*` (6 files), consumed by `server/src/jobs/planReplay.test.ts`, `gateCorpus.test.ts`, `redTaskFileImport.test.ts`, `redReplayCertain.test.ts` and others. | Yes (Architecture field: C16) |
| C6 | Generation manager | None changed. Context only: imported by `jobs.ts:9` (type only). | Not in this milestone's claim; context |
| C7 | Ollama client | None changed. Context only: imported by `jobs.ts:10` (type only). | Not in this milestone's claim; context |

Note on C16: `## Components` in `.harness/architecture.md` has no C16 entry. Its responsibility and Location (`server/src/jobs/`) are defined in decision D-M36-1 (`.harness/architecture.md`, line 668) and extended by later decisions. This record attributes by that definition.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type import `OllamaChatClient` from `../generations/manager` (context; line not changed by M63zzzzzb) | `server/src/jobs/jobs.ts:9` |
| C16 | C7 | Type imports `OllamaChatRequest`, `OllamaChatResponse` from `../ollama/client` (context; line not changed by M63zzzzzb) | `server/src/jobs/jobs.ts:10` |

No added or removed line in the milestone diff contains an import, call, spawn or request crossing from C16 into any other component (checked against `generations/`, `ollama/`, `http/`, `shared/`, `models/`, `web/`, `edits/`, `fetch(`, `Bun.spawn`, `spawn(`).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file, name matches no agreed component and no file in the milestone. Its name resembles `workerTurn.ts`, but nothing in the repository imports it. Not attributed. |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | A test for `./e2e-runner` (harness end-to-end driver tooling). It is not part of the milestone's red-stage refactor and no agreed component covers the e2e driver. Not attributed. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png`, `reports/linkedin-graphic-src/*` (5 files) (untracked, 10 files) | Reports and graphics, not system code. No agreed component owns them. Not attributed. |
| `research_notes/Model roles and upgrade options/*` (untracked, 4 files) | Research notes, not system code. No agreed component owns them. Not attributed. |

## Claim vs Observation

- Claimed `C16`: the diff contains C16 (all 14 tracked changes are in `server/src/jobs/`, the component's Location). Matches.
- No component was observed that was not claimed. No `NEW-` component was identified.
- Observed C6 and C7 appear only as unchanged type-import context in `jobs.ts`. They were not claimed and were not changed by this milestone.
- The milestone's change set includes 39 untracked files outside `.harness/` (23 attributed to C16 as fixtures, 16 unmapped). These are uncommitted and are not in the commit range `b47cc4b2..HEAD`.
- C16 has no `## Components` entry in `architecture.md`; its definition is in D-M36-1 (line 668).
