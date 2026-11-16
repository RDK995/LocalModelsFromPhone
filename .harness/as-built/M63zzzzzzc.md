# As Built — M63zzzzzzc

Baseline: b005d5fd0b46a6af259b6c25499279d3fc4ee90f
Change source: git diff b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD (branch m63zzzzzzc-off-limits-block-known-fixes, HEAD 15e74a52), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (uncommitted test file only)"]
  C4 -->|"test imports createProject and createServer; drives job routes"| C16
```

Notes on the diagram: C16 and C4 are both in the agreed claim. C9 is observed only through one uncommitted test file under `server/scripts/`, and that file crosses into no other observed component. The edge is test-only: no production file under `server/src/http/` changed in this milestone.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified, +280/-35), `server/src/jobs/offLimits.ts` (added), `server/src/jobs/knownRepairs.ts` (added), `server/src/jobs/offLimits.test.ts` (added), `server/src/jobs/knownRepairs.test.ts` (added) | Yes (`C16` in Claimed Components; its agreed definition is in decision D-M36-1, not in the `## Components` section) |
| C4 | Server HTTP layer | `server/src/http/jobsOffLimitsBlock.test.ts` (added), `server/src/http/jobsOffLimitsRepair.test.ts` (added), `server/src/http/jobsOffLimitsRepairRed.test.ts` (added). Test files only; no production file under `server/src/http/` changed. | Yes (`C4` in Claimed Components) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted). Header cites M63zx / FR144, so it appears to predate this milestone. | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test code imports `createProject` from the jobs folder and `createServer` from the HTTP layer, then exercises the job routes through the server | `server/src/http/jobsOffLimitsBlock.test.ts` lines 5-6 (`import { createServer, ... } from "./server"`, `import { createProject } from "../jobs/createProject"`); the same two imports at lines 5-6 of `jobsOffLimitsRepair.test.ts` and `jobsOffLimitsRepairRed.test.ts` |

Intra-component imports, not drawn as edges (both ends are C16):
- `server/src/jobs/jobs.ts` imports `blockDecision` from `./offLimits` and `KNOWN_REPAIRS` from `./knownRepairs` (diff lines `+import { blockDecision, type BlockDecision } from "./offLimits";` and `+import { KNOWN_REPAIRS } from "./knownRepairs";`).
- `server/src/jobs/knownRepairs.ts` imports `./reactTsconfig` and `./redRules` (both existing files in `server/src/jobs/`).

No edge was drawn to C7 (Ollama client), C6 (generation manager) or C13/C14 (search). The added lines in `jobs.ts` call `git` through a local helper and the job's own check functions; no Ollama, generation or HTTP route code was added or called in a new way in this diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and empty (0 bytes). Its name matches no agreed responsibility, and no file imports it. Nothing to attribute. |
| `server/fixtures/plan-replies/replies/*.json` (36 files, dated 2026-11-11 to 2026-11-15 in their names) | Uncommitted recorded model-reply fixtures. No agreed component names fixture data, and they are not part of this milestone's source change. |
| `server/fixtures/red-tests/tests/*.json` (36 files, dated 2026-11-11 to 2026-11-15 in their names) | Uncommitted recorded red-test fixtures. Same reason as above. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` | Documentation outside `server/` and `mobile/`. Not a component. |
| `reports/linkedin-graphic-src/` (5 files), `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Marketing graphic assets. Not a component. |
| `research_notes/Model roles and upgrade options/` (4 files) | Research notes. Not a component. |

Total untracked entries from `git status --porcelain -uall` outside `.harness/`: 88. Attributed: 1 (`server/scripts/e2e-runner-package.test.ts`, under C9). Unmapped: 87 (including the empty `orkerTurn.ts`, which is one of the 87). Committed change set: 8 files, all attributed.

Files attributed: 9 of 96 (8 committed + 1 uncommitted).

## Claim vs Observation

- `C4`: claimed, and observed only as three added test files under `server/src/http/`. No production C4 file is in the diff.
- `C16`: claimed, and observed as the modified `jobs.ts` plus four added files in `server/src/jobs/`.
- `C9`: observed as one uncommitted test file under `server/scripts/`. Not claimed.
- `C16` has no `### C16` entry in the `## Components` section of `.harness/architecture.md`. Its definition is in decision D-M36-1 and later decision records. This was observed by searching the document, not from the diff.
- `server/src/jobs/orkerTurn.ts` is an empty untracked file in the jobs folder. It is recorded under Unmapped and not counted as a component.
- Uncommitted work exists outside `.harness/` (the untracked files above). The commit rule was not applied to these files at the time of recording.
