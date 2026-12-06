# As Built — M63zzzb

Baseline: a5b96b66a92521688b344fa7c9dd12d044ee3d29
Change source: git diff a5b96b66a92521688b344fa7c9dd12d044ee3d29 HEAD (branch m63zzzb-plain-page-checks), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  NEW1["NEW-check-menu-steps (unplanned)"]
  C4["C4 — Server HTTP layer (context, test files only)"]
  C5["C5 — Model manager (context, test-only import)"]
  C6["C6 — Generation manager (context, test-only import)"]
  C7["C7 — Ollama client (context, test-only import)"]
  C16 -->|"checkMenu.ts reads ken-menu.steps.ts and copies it into the job working copy as features/steps/ken-menu.steps.ts"| NEW1
  C4 -.->|"test imports ../jobs/createProject, ../jobs/featureStore"| C16
  C4 -.->|"test imports ../models/manager, ../generations/manager, ../ollama/client"| C5
  C4 -.->|"test imports ../generations/manager"| C6
  C4 -.->|"test imports ../ollama/client"| C7
  C16 -.->|"test imports ../http/server"| C4
  C16 -.->|"test imports ../models/manager"| C5
  C16 -.->|"test imports ../generations/manager"| C6
  C16 -.->|"test imports ../ollama/client"| C7
```

Solid edge: runtime crossing in this milestone's code. Dotted edges: imports that exist only in test files.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M), `server/src/jobs/featurePlan.ts` (M), `server/src/jobs/interactionDeps.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/checkMenuMoveGroup.test.ts` (A), `server/src/jobs/checkMenuPlainPage.test.ts` (A), `server/src/jobs/checkMenuPlainPageMenu.test.ts` (A), `server/src/jobs/featurePlanMovedSteps.test.ts` (A), `server/src/jobs/interactionDepsPlainPage.test.ts` (A) | Yes (Architecture field: C16) |
| C4 | Server HTTP layer | `server/src/http/jobsMenuStepMoved.test.ts` (A), `server/src/http/jobsMenuStepMovedFeatureChecks.test.ts` (A), `server/src/http/scenarioReviewMenuInteraction.test.ts` (A). Test files only; no C4 source file changed. | No |
| NEW-check-menu-steps | Check menu step definitions (unplanned) | `server/check-menu/typescript/ken-menu.steps.ts` (M). Responsibility: the step definitions a job's own typecheck and test run uses for menu steps, including opening a plain HTML page in a simulated browser page and checking an element's text. Not named in any agreed component's Responsibility. | No |

Note: C16 has no entry under `## Components` in `architecture.md`; its definition is in the deviation D-M36-1 (`server/src/jobs/`). It is matched here by that location and responsibility.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | NEW-check-menu-steps | File read and copy: the menu step file is read from the server tree and placed in each job's working copy | `server/src/jobs/checkMenu.ts` line 449 `MENU_STEP_FILE = "features/steps/ken-menu.steps.ts"`, line 452 `join(import.meta.dir, "..", "..", "check-menu", "typescript", "ken-menu.steps.ts")`, lines 461-470 `menuStepFileContent(language)` |
| C4 (test) | C16 | Test imports of jobs code | `server/src/http/jobsMenuStepMoved.test.ts` imports `../jobs/createProject`; `server/src/http/jobsMenuStepMovedFeatureChecks.test.ts` imports `../jobs/featureStore`, `../jobs/createProject` |
| C4 (test) | C5 | Test import of the model manager | `server/src/http/jobsMenuStepMovedFeatureChecks.test.ts`: `import { ModelManager } from "../models/manager"` |
| C4 (test) | C6 | Test import of the generation manager | `server/src/http/jobsMenuStepMovedFeatureChecks.test.ts`: `import { GenerationManager } from "../generations/manager"` |
| C4 (test) | C7 | Test import of the Ollama client | `server/src/http/jobsMenuStepMovedFeatureChecks.test.ts`: `import { OllamaClient } from "../ollama/client"` |
| C16 (test) | C4 | Test import of the server factory | `server/src/jobs/featurePlanMovedSteps.test.ts`: `import { createServer, setValidToken, type OllamaStateClient } from "../http/server"` |
| C16 (test) | C5 | Test import of the model manager | `server/src/jobs/featurePlanMovedSteps.test.ts`: `import { ModelManager } from "../models/manager"` |
| C16 (test) | C6 | Test import of the generation manager | `server/src/jobs/featurePlanMovedSteps.test.ts`: `import { GenerationManager } from "../generations/manager"` |
| C16 (test) | C7 | Test import of the Ollama client | `server/src/jobs/featurePlanMovedSteps.test.ts`: `import { OllamaClient } from "../ollama/client"` |

Not drawn: `jobs.ts`, `featurePlan.ts`, `checkMenu.ts` and `interactionDeps.ts` import each other and `scenarios.ts`, `packageInstall.ts` and `interactionDeps.ts` inside C16 (for example `checkMenu.ts` line 11 `import { NPM_NAME } from "./packageInstall"`). Those are inside one component and are not drawn. No new runtime call from C16 to C5, C6, C7, C12 or C13 appears in the diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`). A Markdown report outside any component location; no code responsibility. Not part of this milestone's commits. |
| `reports/Model roles and upgrade options.md` | Untracked (`git status --porcelain`). A Markdown report outside any component location; no code responsibility. Not part of this milestone's commits. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (`git status --porcelain`). Research notes outside any component location; no code responsibility. Not part of this milestone's commits. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked (`git status --porcelain`). Its header says "M63zx / FR144 / AC142" and it tests `./e2e-runner`, which is another milestone's test tooling (server/scripts, C9 role per D-M63zs-1 and D-M63zi-1). Not committed on this branch and not part of M63zzzb's committed diff. |

## Claim vs Observation

- Claimed C16 and the diff contains C16 code (checkMenu, featurePlan, interactionDeps, jobs.ts and the jobs tests). Claim matches.
- Observed, not claimed: `NEW-check-menu-steps`. Its only file is `server/check-menu/typescript/ken-menu.steps.ts`, which is outside the claimed component's stated Location (`server/src/jobs/`).
- Observed, not claimed: `C4`. Its three files are test files in `server/src/http/`. No C4 source file changed in this milestone.
- Uncommitted work in the tree at record time: four untracked entries outside `.harness/` (see Unmapped Files). The commit rule in the milestone's flow was not followed for these entries; they are recorded, not attributed.
