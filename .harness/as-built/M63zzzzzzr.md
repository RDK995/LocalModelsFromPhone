# As Built — M63zzzzzzr

Baseline: 494b0c4f5e5423cd45e580068410e1707ed9bc48
Change source: git diff 494b0c4f 5af8762b (committed, 5 commits e7dfbba0..5af8762b) plus git status --porcelain (uncommitted, outside .harness/)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C4["C4 — Server HTTP layer"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16["C16 — Jobs and projects"]
  NEWSHARED["NEW-shared-api (unplanned)"]
  NEWE2E["NEW-e2e-runner (unplanned, uncommitted)"]
  C1 -->|"job screens use the API client (jobsScreen.ts:18-19; job/[id].tsx:30-31)"| C2
  C1 -->|"wire types, type-only imports (job/[id].tsx:26; jobProgress.ts:7)"| NEWSHARED
  C4 -->|"job and feature routes import JobService, job/feature stores (jobRoutes.ts:5-13)"| C16
  C4 -->|"wire types (jobRoutes.ts:16)"| NEWSHARED
  C4 -->|"type import OllamaChatClient (jobRoutes.ts:14)"| C6
  C16 -->|"model chat calls through the Ollama client (jobs.ts:14, :7299, :7313)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx`, `mobile/src/ui/jobProgress.ts`, `mobile/src/ui/jobProgress.test.ts`, `mobile/src/ui/jobsScreen.ts`, `mobile/src/ui/jobsScreen.test.ts`, `mobile/src/app-routing/jobsScreens.structure.test.ts` (6 files) | Yes |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (1 file; its 16 test siblings are attributed to C16, see below) | No |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts`, `server/src/jobs/jobStore.ts`, and 16 test files under `server/src/http/` that exercise job and feature behaviour through C4's routes: `featureSlotAnswers.test.ts`, `jobsCoderModel.test.ts`, `jobsDomTestPreload.test.ts`, `jobsJestDomMatchers.test.ts`, `jobsJestDomTypes.test.ts`, `jobsJobModel.test.ts`, `jobsLockfileSync.test.ts`, `jobsPackages.test.ts`, `jobsPackagesAutoAllow.test.ts` (added), `jobsPackagesRestore.test.ts`, `jobsReactPairInstall.test.ts`, `jobsReactTsconfig.test.ts`, `jobsRedInstall.test.ts`, `jobsRedInstallCarryOver.test.ts`, `jobsResumeRestorePackages.test.ts`, `jobsScreenKitPackages.test.ts` (18 files in total for C16) | Yes |
| NEW-shared-api | Shared wire types for the phone and the server (`shared/api.ts`); the shapes the job routes and the phone screens both type against | `shared/api.ts` (1 file) | No |
| NEW-e2e-runner | Mac-side test tooling: an e2e runner package test (`server/scripts/e2e-runner-package.test.ts`). Its header cites M63zx / FR144, not this milestone. Untracked. | `server/scripts/e2e-runner-package.test.ts` (1 file, uncommitted) | No |

Context only (crossed by this milestone's code, not changed by it): C2 (`mobile/src/api/`, not in the change set), C6 (`server/src/generations/`, not in the change set), C7 (`server/src/ollama/`, not in the change set).

Count check: the change set is 146 files (26 committed, 120 untracked). 27 are attributed (26 committed plus the e2e runner test). 119 are under Unmapped Files.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 (context) | Phone job screen imports the API client and error mapping | `mobile/src/ui/jobsScreen.ts:18-19` (`import type { APIClient } from "@/api/client"`, `import { ServerError } from "@/api/client"`); `mobile/src/app/job/[id].tsx:30-31` (`@/api/secureStoreToken`, `@/api/expoFetchClient`) |
| C1 | NEW-shared-api | Type-only wire shapes (`JobView`, `JobState`, `FeatureView`, `SignOffView`) | `mobile/src/app/job/[id].tsx:26`; `mobile/src/ui/jobProgress.ts:7` |
| C4 | C16 | Job and feature routes call the job service and stores (the `package/allow` and `package/refuse` routes are in this file's scope); the server tests create a server and a project through this boundary | `server/src/http/jobRoutes.ts:5-13` (`../jobs/jobs`, `../jobs/jobStore`, `../jobs/featureStore`, `../jobs/projects`); `server/src/http/jobsPackagesAutoAllow.test.ts:5-6` (`./server`, `../jobs/createProject`) (test-only for the second citation) |
| C4 | NEW-shared-api | Route wire types | `server/src/http/jobRoutes.ts:16` (`@shared/api`) |
| C4 | C6 (context) | Type-only import of the Ollama chat client type from the generation manager module | `server/src/http/jobRoutes.ts:14` (`../generations/manager`) |
| C16 | C7 (context) | Job model chat requests through the Ollama client | `server/src/jobs/jobs.ts:14` (`../ollama/client`); `server/src/jobs/jobs.ts:7299` (`this.ollama.chat(request)`); `server/src/jobs/jobs.ts:7313` (`this.ollama.chat(request, signal)`) |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. The name does not match any responsibility; there is no content to attribute. |
| `server/fixtures/plan-replies/replies/*.json` (63 files, dated 2026-11-11 to 2026-11-18, names carry run ids such as `__plan-1.json`) | Untracked and not in the commit range. They look like captured run output, not code. No component Location covers `server/fixtures/`. Individual contents not inspected. |
| `server/fixtures/red-tests/tests/*.json` (41 files, dated 2026-11-11 to 2026-11-18) | Untracked and not in the commit range. Same reason as above: captured run output, no component Location covers it. Individual contents not inspected. |
| `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `reports/linkedin-graphic-src/` (5 files), `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` (10 files in total) | Untracked and not in the commit range. Documents and media outside every component Location. Not product code. |
| `research_notes/Model roles and upgrade options/*.md` (4 files) | Untracked and not in the commit range. Research notes outside every component Location. Not product code. |

## Claim vs Observation

- Claimed C2 (App server client): the diff contains no file that constitutes it. `mobile/src/api/` has no changed file in the change set.
- Observed C4 (Server HTTP layer), via `server/src/http/jobRoutes.ts` and the server test files: not in the Architecture field of this milestone.
- Observed NEW-shared-api (`shared/api.ts`): not claimed. The decision records D-M49-1 and D-M53-1 in `architecture.md` say wire shapes are declared there, but no agreed `C<n>` id owns that file.
- Observed NEW-e2e-runner (`server/scripts/e2e-runner-package.test.ts`): not claimed, and untracked (not committed to this milestone's branch).
- Location variance for C1: the Location line says `mobile/app/`. That directory does not exist in the repository. The job route is at `mobile/src/app/job/[id].tsx`.
- C16 is not in the `## Components` section of `architecture.md`, which lists C1 to C15. C16's definition is in the decision records (D-M36-1 and later). Its Location `server/src/jobs/` matches the observed files.
