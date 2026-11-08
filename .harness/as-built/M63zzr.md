# As Built — M63zzr

Baseline: 4274413e22d083a701a22cb728789cf26a92d27c
Change source: git diff 4274413e22d083a701a22cb728789cf26a92d27c HEAD (plus `git status --porcelain` for uncommitted files outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C9["C9 — Mac ops tooling (test tooling role, server/scripts)"]
  C16["C16 — Jobs and projects"]
  C7["C7 — Ollama client (context, unchanged)"]
  C4 -->|"JobsOptions.checkMenu flag and projectCommands callback"| C16
  C9 -->|"scripted model replies for a menu job (stub test server runs C4/C16)"| C16
  C16 -->|"job and feature model calls, pre-existing (context)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/checkMenu.ts (M); server/src/jobs/featurePlan.ts (M); server/src/jobs/featureQuestions.ts (M); server/src/jobs/jobs.ts (M); server/src/jobs/featurePlanMenu.test.ts (A) | Yes |
| C4 | Server HTTP layer | server/src/http/featureRoutes.ts (M); server/src/http/featureChecksMenu.test.ts (A); server/src/http/featureChecksPutInMenu.test.ts (A); server/src/http/featureJobCheckStepsMenu.test.ts (A) | No |
| C9 | Mac ops tooling (test tooling role per D-M63zi-1 and D-M63zs-1) | server/scripts/e2e-stub-model.ts (M); server/scripts/e2e-runner-package.test.ts (untracked, uncommitted) | No |
| C7 | Ollama client | none changed; context only for the C16 -> C7 edge | n/a (context) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | `checkMenu` flag and a `projectCommands(name)` callback passed into the job options built for C16's feature calls | `server/src/http/featureRoutes.ts` diff, added lines inside `buildFeatureRoutes` (`checkMenu: options.checkMenu,` and `projectCommands: (name) => ...`); the callback reads `readProjectsConfig` from `../jobs/projects` (import at featureRoutes.ts line 20) |
| C9 | C16 | Scripted model replies that drive a menu job and its feature checks calls through the server copy that runs C4/C16 | `server/scripts/e2e-stub-model.ts` line 12 (`import ... from "./fake-ollama"`), line 77 (`startFakeOllama({ ..., chatReply: (req) => ... })`), and the `MENU_CHECK` reply shape; the test server that runs C4/C16 is described in D-M63zi-1 |
| C16 | C7 | Job and feature model calls (context: pre-existing crossing, not changed by this milestone) | `server/src/jobs/jobs.ts` line 10 (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`) |

Intra-component imports inside C16 (for example `featurePlan.ts` importing `checkMenuBlock`, `checkMenuProposal`, `menuFor` from `./checkMenu`, and `jobs.ts` importing `checkMenuBlock` from `./checkMenu`) are not drawn: they stay inside one component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/index.ts (M) | Server entry point (startup and environment wiring). No agreed component's responsibility covers startup wiring. The change moves the job options into `mainJobsOptions(env)` and sets `checkMenu: true` in them (the switch-on for C16). Not attributed to C4 or C16 to avoid guessing. |
| server/src/indexJobsOptions.test.ts (A) | Tests `mainJobsOptions` in `server/src/index.ts`, the unmapped entry point above. |
| reports/M51 series audit.md (untracked) | Written report, not system code. No component responsibility. |
| reports/Model roles and upgrade options.md (untracked) | Written report, not system code. No component responsibility. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md (untracked) | Research note, not system code. |
| research_notes/Model roles and upgrade options/job_model_candidates.md (untracked) | Research note, not system code. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md (untracked) | Research note, not system code. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md (untracked) | Research note, not system code. |

Counts: 19 files in the change set (12 committed, 7 untracked); 11 attributed; 8 unmapped.

## Claim vs Observation

- C4 was observed (featureRoutes.ts and three new test files under `server/src/http/`) but is not in the milestone's claimed components (C16 only).
- C9 was observed (`server/scripts/e2e-stub-model.ts`, modified, and `server/scripts/e2e-runner-package.test.ts`, untracked) but is not in the milestone's claimed components.
- Not a component mismatch, but outside the commit rule: `server/scripts/e2e-runner-package.test.ts` and the six files under `reports/` and `research_notes/` are untracked on the milestone branch. The test's header cites M63zx, not M63zzr.
