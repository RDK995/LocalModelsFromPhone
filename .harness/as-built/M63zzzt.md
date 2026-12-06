# As Built — M63zzzt

Baseline: 85d23b68733db3c98887344d77ce7da9ff4cafea
Change source: git diff 85d23b68 HEAD (6 changed files in the commit range 5b0733c9..8ff69868), plus git status --porcelain (7 untracked files outside .harness/: 1 script and 6 report or research files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C9["C9 — Mac ops tooling (test tooling in server/scripts, not claimed)"]
  C16 -->|"test only: starts createServer() in-process and fetches job routes on 127.0.0.1"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/planAccept.ts (M); server/src/jobs/planProjectCommand.ts (A); server/src/jobs/settledCommandScenarios.ts (M); server/src/jobs/planAcceptProjectCommand.test.ts (A); server/src/jobs/settledCommandScenariosPackages.test.ts (A); server/src/http/jobsPlanProjectCommand.test.ts (A, lives in C4's directory but tests C16's job API and plan acceptance through C4's createServer) | Yes |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1 and D-M63zs-1; the C9 Responsibility line does not name test tooling) | server/scripts/e2e-runner-package.test.ts (untracked, not in the commit range) | No |
| C4 | Server HTTP layer | Context only: no C4 file is in the change set. Imported by server/src/http/jobsPlanProjectCommand.test.ts | Not observed as changed |

## Edges Observed

Cross-component edges (drawn):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (server/src/http/jobsPlanProjectCommand.test.ts) | C4 (server/src/http/server.ts) | Test-only. Starts the server in-process and calls its routes over loopback HTTP | line 5 `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; lines 59-60 `fetch(\`http://127.0.0.1:${server.port}${path}\`, ...)` |

Within-component imports (not drawn; recorded for completeness):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| planAccept.ts (C16) | planProjectCommand.ts (C16) | `gateProjectCommandScenariosLast` call before placement (FR190 (1)) | line 9 import; call site in acceptPlanReply, after gateSharedScenariosLate |
| planProjectCommand.ts (C16) | checkMenu.ts (C16, pre-existing) | `TYPESCRIPT_MENU`, `PYTHON_MENU` read to find project-command phrases | line 6 import |
| planAccept.ts (C16) | taskPlan, taskPlanDerive, taskPlanScenarioFiles, taskPlanPlaceholder (C16) | pre-existing plan-accept pipeline | lines 10-13 imports |
| planAcceptProjectCommand.test.ts (C16) | planAccept, planReplay, allowList, createProject, planProjectCommand (C16) | unit tests | lines 4-8 imports |
| settledCommandScenariosPackages.test.ts (C16) | settledCommandScenarios, taskPlanScenarioFiles (C16) | unit tests | lines 5-6 imports |
| settledCommandScenarios.ts (C16) | scenarios (C16) | type import only | line 1 |
| e2e-runner-package.test.ts (C9) | e2e-runner.ts (C9) | test imports its runner; the runner's HTTP target is a loopback stub, and the file header states nothing real is contacted | line 6 import; line 76 `async fetch(req)` stub |

Not drawn: the job test's `fakeOllama` stub (in place of C7) means no C16 to C7 call happens in this milestone's code.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked Markdown report at repository root. Not code of any agreed or new component |
| reports/Model roles and upgrade options.md | Untracked Markdown report at repository root. Not code of any agreed or new component |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked research note. Not code of any agreed or new component |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Untracked research note. Not code of any agreed or new component |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Untracked research note. Not code of any agreed or new component |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Untracked research note. Not code of any agreed or new component |

## Claim vs Observation

- Claimed C16: observed (6 committed files, all under server/src/jobs/ or the job API test).
- Observed C9 (server/scripts/e2e-runner-package.test.ts): not claimed. This file is untracked, so it is outside the git diff range and was taken from git status.
- Claimed C16 realised through FR190 (1), (2), (3) per commit messages. The code itself carries the FR190 (1) and (2) markers (planProjectCommand.ts header, planAccept.ts comment, settledCommandScenarios.ts comment). The FR190 (3) test is server/src/http/jobsPlanProjectCommand.test.ts.
- C4 is not changed in this milestone. Its only appearance is an import in a test file attributed to C16.

Counts: 13 files in the change set (6 committed, 7 untracked). 7 attributed (6 to C16, 1 to C9). 6 unmapped.
