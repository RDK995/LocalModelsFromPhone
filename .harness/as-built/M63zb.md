# As Built — M63zb

Baseline: d270ed88dadca7f849c87f591f34c77606d26f84
Change source: git diff d270ed88dadca7f849c87f591f34c77606d26f84 HEAD (branch m63zb-keyboard-safe-text-boxes, HEAD 6a2404f4; 5 commits, 11 files, +454/-10 excluding `.harness/`). `git status --porcelain` also showed 3 untracked paths outside `.harness/` (see Unmapped Files).

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C3["C3 — Phone storage (context)"]
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  C1 -->|"createAPIClient from @/api/expoFetchClient"| C2
  C1 -->|"getToken / saveToken / clearToken from @/api/secureStoreToken"| C3
  C4 -->|"test-only imports of ../jobs/featureStore, ../jobs/createProject"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (M), `mobile/src/app/feature/[id].tsx` (M), `mobile/src/app/settings.tsx` (M), `mobile/src/app/setup.tsx` (M), `mobile/src/ui/growingBox.ts` (A), `mobile/src/ui/growingBox.test.ts` (A), `mobile/src/ui/useGrowingBoxAboveKeyboard.ts` (A), `mobile/src/app-routing/keyboardAboveBox.structure.test.ts` (A), `mobile/src/app-routing/keyboardGrowingBox.structure.test.ts` (A) | Yes (C1 in Realises: FR124 is not listed in C1's Realises line; see Claim vs Observation) |
| C4 | Server HTTP layer | `server/src/http/featureTryAgainNote.test.ts` (M, test file only) | Yes |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M) | Yes (defined by D-M36-1, not in the `## Components` section, which lists C1–C15) |

Context (not changed by this milestone, touched only as an edge target): C2 (`mobile/src/api/`), C3 (bearer-token storage, `mobile/src/api/secureStoreToken`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Screen calls the API client factory | `mobile/src/app/job/[id].tsx:30` and `mobile/src/app/feature/[id].tsx:30`: `import { createAPIClient } from "@/api/expoFetchClient"` (pre-existing import; these files are in the change set) |
| C1 | C3 | Screen reads/writes the bearer token | `mobile/src/app/job/[id].tsx:29` and `mobile/src/app/feature/[id].tsx:29`: `getToken` from `@/api/secureStoreToken`; `mobile/src/app/settings.tsx:22`: `saveToken, clearToken`; `mobile/src/app/setup.tsx:21`: `saveToken` (pre-existing imports) |
| C4 | C16 | Test-only: the HTTP test harness imports the jobs and feature stores | `server/src/http/featureTryAgainNote.test.ts:7-9`: `import { FeatureStore } from "../jobs/featureStore"`, `import { TRY_AGAIN_NOTE_PREFIX } from "../jobs/featureQuestions"`, `import { createProject } from "../jobs/createProject"` (pre-existing; this milestone changed only line 161 of that file) |

Not drawn: no runtime request from C1 to C4 appears in the change set. The new growing-box files import only `react`, `react-native` and `./growingBox` (internal to C1). `server/src/jobs/jobs.ts` changed one expression and has no new import.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status`), outside `.harness/`, a Markdown report. No system responsibility; not in any milestone commit. |
| `reports/Model roles and upgrade options.md` | Untracked, outside `.harness/`, a Markdown report. No system responsibility; not in any milestone commit. |
| `research_notes/Model roles and upgrade options/` | Untracked directory, outside `.harness/`, research notes (Markdown). No system responsibility; not in any milestone commit. |

## Claim vs Observation

- C4 is claimed. The only changed file under its location (`server/src/http/`) is a test file, and the change is one line: `decisions(f).at(-1)` replaced by `decisions(f)[decisions(f).length - 1]` (`server/src/http/featureTryAgainNote.test.ts:161`). No HTTP-layer source file changed.
- C16 is claimed. The only changed file under its location (`server/src/jobs/`) is `server/src/jobs/jobs.ts`, one expression at line 939: `job.worktree ? headCommitSync(job.worktree.path) : undefined` in place of an unguarded `headCommitSync(job.worktree.path)` in the send-back round base. C16 is not among the agreed `## Components` entries (C1–C15); it appears only in decision record D-M36-1, and its Location line there is `server/src/jobs/`.
- C1 is claimed. Its `Location` line names `mobile/app/`; no such directory exists. The changed route files are at `mobile/src/app/` (expo-router routes under `src`). They are attributed to C1 on content and `mobile/src/ui/` location.
- Observed but not claimed: none. All three observed components (C1, C4, C16) appear in the claim list.
- Claimed but not observed: none. The milestone's claimed components were C1, C4 and C16, and each has files in the change set.
