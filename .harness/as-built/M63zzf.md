# As Built — M63zzf

Baseline: 90d74eb2bc8a6d0b487ff30555b9731343d5af4e
Change source: git diff 90d74eb2bc8a6d0b487ff30555b9731343d5af4e HEAD (committed: T0 c3be5cbb, T1 40ecd247, T2 5cbc78a2; HEAD b99a58ea) plus `git status --porcelain` for uncommitted work

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (server/scripts/, test tooling role per D-M63zi-1)"]
```

No edge is drawn. Every change in this milestone is inside C16, or is a test file in `server/scripts/` with no import or request to another component. The intra-C16 imports are listed under Edges Observed for transparency but are not component boundary crossings.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/outlineRepairs.ts` (added); `server/src/jobs/jobs.ts` (modified); `server/src/jobs/stepDefinitions.ts` (modified); `server/src/jobs/stepDefinitions.test.ts` (modified); `server/src/http/jobsRedGate.test.ts` (modified, sits in C4's folder but tests the job lifecycle through the job API) | Yes (listed in the Architecture field). Not in the `## Components` section of `architecture.md` (which stops at C15); defined by decision D-M36-1 (`.harness/architecture.md` line 668) and its later extensions. |
| C9 | Mac ops tooling (test tooling role) | `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted, 206 lines) | No. Not in the Architecture field. Attributed by location and by D-M63zi-1 (line 739), which places test tooling in `server/scripts/` under the C9 role. The file's header cites M63zx / FR144 / AC142, not M63zzf. |

## Edges Observed

Boundary crossings between components: none. The table lists the imports that the milestone's code adds or touches, all within C16.

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 `outlineRepairs.ts` | C16 `scenarios.ts` | Pattern and step helpers (intra-component) | `import { patternRegex, type PlainStep } from "./scenarios";` (line 1) |
| C16 `outlineRepairs.ts` | C16 `stepOutlines.ts` | Outline and keyword helpers (intra-component) | `import { effectiveKeyword, stepOutline, ... } from "./stepOutlines";` (line 2) |
| C16 `stepDefinitions.ts` | C16 `outlineRepairs.ts` | `repairStepFileSkeletons`, `OutlineRepair` (intra-component) | `import { repairStepFileSkeletons, type OutlineRepair } from "./outlineRepairs";` |
| C16 `jobs.ts` | C16 `outlineRepairs.ts` | `OutlineRepair` type (intra-component) | `import type { OutlineRepair } from "./outlineRepairs";` |
| C16 `jobs.ts` | C16 `stepDefinitions.ts` | `repairNewStepSkeletons` called in the step-definitions stage (intra-component) | `const repaired = repairNewStepSkeletons(job, language, worktree, preJob, checked.files);` |
| C9 `e2e-runner-package.test.ts` | C9 `e2e-runner.ts` (not changed in this milestone) | Function imports for the runner under test (intra-component) | `import { packageAnswerFor, runFeature, ... } from "./e2e-runner";` |

The C9 test starts its own stub HTTP server on a free loopback port and sends requests only to that stub. It makes no request to C4 or to any other component in this change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Documentation, not code. No agreed component or new component has this responsibility. Not part of the milestone's commits. |
| `reports/Model roles and upgrade options.md` (untracked) | Documentation, not code. Same reason. Not part of the milestone's commits. |
| `research_notes/Model roles and upgrade options/` (untracked folder, 4 files) | Research notes, not code. Same reason. Not part of the milestone's commits. |

## Claim vs Observation

- Claimed C16: observed (5 committed files, all under `server/src/jobs/` or the job-API test; diff stat 357 insertions, 27 deletions).
- Observed C9 (`server/scripts/e2e-runner-package.test.ts`, uncommitted): not in the Claimed Components list.
