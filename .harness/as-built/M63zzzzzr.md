# As Built — M63zzzzzr

Baseline: be7f75630b81c38e6ca0c74068888b6eca5e6f28
Change source: git diff be7f75630b81c38e6ca0c74068888b6eca5e6f28 HEAD (HEAD 90778f5f), plus git status --porcelain for uncommitted work outside `.harness/`

Change set: 69 files outside `.harness/` (9 committed in the range, 60 uncommitted in the working tree).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9["C9 — Mac ops tooling (uncommitted, not this milestone's subject)"]
  C16 -->|"test imports createServer, setValidToken from ./server"| C4
```

No edge is drawn for C9. Its one attributed file is a test-runner test that names M63zx in its header, and it has no import or call into C16 or C4 in this change set.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/jobs.ts` (M); `server/src/jobs/importedPackages.ts` (A); `server/src/jobs/importedPackages.test.ts` (A); `server/src/http/jobsResumeRestorePackages.test.ts` (A); `server/src/http/jobsDomTestPreload.test.ts` (M); `server/src/http/jobsFreshRetryTestSetup.test.ts` (M); `server/src/http/jobsJestDomMatchers.test.ts` (M); `server/src/http/jobsJestDomTypes.test.ts` (M) | Yes (the only claimed component). Note: the six `server/src/http/` test files sit under C4's Location, but their content drives the job lifecycle, so they are attributed to C16. |
| C9 | Mac ops tooling, test tooling role in `server/scripts/` | `server/scripts/e2e-runner-package.test.ts` (untracked; header says M63zx / FR144, not this milestone) | No |
| C4 | Server HTTP layer | none in this change set (context only, via the test import edge above) | Not claimed for this milestone |

Within C16, `importedPackages.ts` is a helper module used by `jobs.ts` (`import { importedPackages } from "./importedPackages"`, jobs.ts line 47). It is recorded as part of C16 and not as a new component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files in `server/src/http/`) | C4 (`server/src/http/server.ts`) | Test-time import of the server factory and token setter | `server/src/http/jobsResumeRestorePackages.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Internal, not drawn as component edges (both ends are C16):
- `jobs.ts` imports `./importedPackages` (line 47).
- `jobs.ts` `packageListGuard` calls `this.installPackage`, `this.setUpAfterInstall`, `this.packageInManifest`, `this.restoreAllowedPackages`, and `changedPaths` from `./taskGuards`. All are C16 members.
- The jobs test files import `../jobs/createProject`, `../jobs/domTestPreload` (C16).

No new cross-component call was added by `jobs.ts` in this range. The `installPackage` process spawn it reuses was already present before the baseline.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file, name matches no agreed component responsibility, not in the committed range. Looks like a stray file. |
| `server/fixtures/plan-replies/replies/*.json` (29 files, untracked, dated 2026-11-11 to 2026-11-15) | Captured run data written by the e2e loop, not code. No component's responsibility covers it, and it is not evidently this milestone's work. |
| `server/fixtures/red-tests/tests/*.json` (15 files, untracked, same dates) | Captured run data written by the e2e loop, not code. Same reason as above. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/*` (14 files, untracked) | Reports and research notes, not product code. No agreed component covers them, and nothing links them to M63zzzzzr. |

## Claim vs Observation

- The claimed component C16 is in the diff. It is attributed to the committed `server/src/jobs/` files and to the job-related test files.
- C16 has no entry under `## Components` in `.harness/architecture.md` (that section stops at C15). Its definition is only in Deviations D-M36-1 (line 668), which names location `server/src/jobs/`. The C16 attribution above relies on that Deviations entry.
- Observed but not claimed: C9. `server/scripts/e2e-runner-package.test.ts` is in the working tree, uncommitted, and is not part of this milestone's commits. It is listed here because the rule is to record uncommitted work in the change set.
- Uncommitted work escaped the commit rule: 60 non-`.harness/` files are untracked in the working tree (listed under Unmapped, plus the one C9 file).
