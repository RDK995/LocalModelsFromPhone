# As Built — M63zzzzl

Baseline: e093d48c83632fddb4bf3f60e41a8657ae68a69c
Change source: git diff e093d48c83632fddb4bf3f60e41a8657ae68a69c HEAD (10 committed files, 7 commits on the milestone branch), plus `git status --porcelain` for uncommitted work (20 untracked entries; no tracked file was modified outside the commits). `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (uncommitted test file)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C6["C6 — Generation manager (context, not changed)"]
  C7["C7 — Ollama client (context, not changed)"]
  C16 -->|"test imports createServer and drives the HTTP routes (server/src/http/jobsRedNoTestChange.test.ts:3, server/src/http/jobsCheckOnlyTask.test.ts:5)"| C4
  C16 -->|"imports OllamaChatClient type (server/src/jobs/jobs.ts:9, pre-existing)"| C6
  C16 -->|"imports OllamaChatRequest / OllamaChatResponse types (server/src/jobs/jobs.ts:10, pre-existing)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts`, `server/src/jobs/taskRedGreen.ts`, `server/src/jobs/taskRedGreen.test.ts`, `server/src/http/jobsCheckOnlyTask.test.ts`, `server/src/http/jobsFreshRetryTestSetup.test.ts`, `server/src/http/jobsPackagesRestore.test.ts`, `server/src/http/jobsRedGreen.test.ts`, `server/src/http/jobsRedNoTestChange.test.ts` (new), `server/src/http/jobsSplitFreshLadder.test.ts`, `server/src/http/jobsSplitReset.test.ts` | Yes (the milestone's Architecture field is C16). Note: the seven `server/src/http/*.test.ts` files sit in C4's folder; they are attributed to C16 because they test the job lifecycle (FR208), not the HTTP layer. |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted; header cites M63zx / FR144) | No |

No `NEW-<name>` component was found. The bounce logic (FR208) is inside C16's existing red-stage code path in `jobs.ts` and `taskRedGreen.ts`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (job lifecycle tests) | C4 (server HTTP layer) | Tests call `createServer` and `setValidToken` and drive the routes; test-only | `server/src/http/jobsRedNoTestChange.test.ts:3` (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`); `server/src/http/jobsCheckOnlyTask.test.ts:5` (same import) |
| C16 (`jobs.ts`) | C6 (generation manager) | Type import of the chat client; pre-existing, not added by this milestone's diff | `server/src/jobs/jobs.ts:9` (`import type { OllamaChatClient } from "../generations/manager"`) |
| C16 (`jobs.ts`) | C7 (Ollama client) | Type import of request and response shapes; pre-existing, not added by this milestone's diff | `server/src/jobs/jobs.ts:10` (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`) |

The milestone's own production change (`jobs.ts` red-stage branch, `checkRed` extra parameter `noTestChangeBounce`, and `taskRedGreen.ts` flag `noTestChange`) adds no new import and no new call to any other component. Within C16, `checkRed` is called from `jobs.ts` and `checkRedStage` is imported from `taskRedGreen.ts`; these are intra-component and not drawn.

No edge was drawn for `server/scripts/e2e-runner-package.test.ts`: it imports only `./e2e-runner` and talks to a stub server it starts on `127.0.0.1` (lines 75 and 103). It contains no import of C4 or C16 code.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. No content, so no responsibility can be read. The name does not match any agreed component. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json` | Untracked recorded reply fixture (timestamped 2026-11-11). Not committed. Not tied to a specific component by its own content. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json` | Same as above. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json` | Same as above. |
| `server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json` | Untracked recorded red-test fixture. Not committed. Not tied to a specific component by its own content. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a2.json` | Same as above. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t1-a1.json` | Same as above. |
| `reports/M51 series audit.md` | Untracked report document. Outside any component's responsibility, and not in this milestone's commits. |
| `reports/Model roles and upgrade options.md` | Same as above. |
| `reports/linkedin-graphic-src/` | Untracked directory of report graphics. Not a component responsibility. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked report graphic. Not a component responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked report video. Not a component responsibility. |
| `reports/linkedin-self-fixing-loop.png` | Untracked report graphic. Not a component responsibility. |
| `research_notes/Model roles and upgrade options/` | Untracked research-notes directory. Not a component responsibility. |

## Claim vs Observation

- Claimed C16: present in the diff (all 10 committed files are C16 by the attribution above).
- Observed C9 (`server/scripts/e2e-runner-package.test.ts`, uncommitted): not claimed. This is the only observed component that was not claimed.
- Context only, not changed by this milestone: C4, C6, C7. They appear only as edges from C16's files, not as components this milestone built.
- Uncommitted at record time: 20 untracked entries, listed under Unmapped Files, plus the C9 file above. The `git status` output shows no modified tracked files outside `.harness/`.
- Counts: 11 of 30 entries attributed (10 committed C16 files, 1 uncommitted C9 file); 19 entries unmapped. Directory entries are counted once.
