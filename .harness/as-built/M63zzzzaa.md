# As Built — M63zzzzaa

Baseline: 0916d38df3ce4ebdb737a61a2692935e721af663
Change source: git diff 0916d38d HEAD (HEAD f86a54dd), plus git status --porcelain for uncommitted files (`.harness/` excluded throughout)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C7["C7 — Ollama client (context)"]
  C6["C6 — Generation manager (context)"]
  C9["C9 — Mac ops tooling / server/scripts (context)"]

  C16 -->|"chat requests via injected client (this.ollama.chat)"| C7
  C16 -->|"type OllamaChatClient (manager type)"| C6
  C16 -->|"type PlanReplyFixture (type-only import)"| C9
```

Notes on the diagram:
- The git CLI is spawned from C16 (`taskGuards.ts:41`, `jobs.ts:2744`, `jobs.ts:3107`) but git is not an architecture component, so it is not drawn.
- The three edges to C6, C7 and C9 are pre-existing lines in files this milestone changed. None of those lines was added or altered by the milestone (checked against the diff: no `+`/`-` line touches them).
- C16 is defined in the architecture's decision records (D-M36-1 and later), not in the `## Components` list, which ends at C15.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 25 committed: 18 under `server/src/jobs/` (jobs.ts, planAccept.ts, planReplay.ts, projectPath.ts, redPaths.ts, redTestShape.ts, taskGuards.ts, taskPlan.ts, taskPlanDerive.ts, taskPlanFillTestFile.ts, taskPlanPlaceholder.ts, taskPlanScenarioFiles.ts, workerTurn.ts, plus tests projectPath.test.ts, planAcceptPathTidy.test.ts, redTestShapeRootSlash.test.ts, workerTurnPathTidy.test.ts, taskPlanCheckedFiles.test.ts); 7 under `server/fixtures/` (plan-replay replies and red-test fixtures, `known-wrong.json` modified) | Yes (Architecture field) |
| C9 | Mac ops tooling (test tooling under `server/scripts/`, per D-M63zi-1) | `server/scripts/e2e-runner-package.test.ts` (untracked; not in the M63zzzzaa commit range) | No |

Context only (crossed into, not part of this milestone's files): C6 (type import), C7 (call), C9 (type import from `server/scripts/plan-replay-collect`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Streamed Ollama chat calls through the injected `ollama` client | `server/src/jobs/jobs.ts:5191` (`this.ollama.chat(request)`), `jobs.ts:5205` (`this.ollama.chat(request, signal)`); type import `jobs.ts:10` (`OllamaChatRequest`, `OllamaChatResponse` from `../ollama/client`) |
| C16 | C6 | Type reference to the generation manager's chat-client type | `server/src/jobs/jobs.ts:9` (`import type { OllamaChatClient } from "../generations/manager"`), constructor parameter `jobs.ts:754` |
| C16 | C9 (test tooling) | Type-only import of a fixture type from the scripts folder | `server/src/jobs/planReplay.ts:8` (`import type { PlanReplyFixture } from "../../scripts/plan-replay-collect"`) |

Not drawn:
- C16 → git CLI (external process, not a component): `server/src/jobs/taskGuards.ts:41` (`Bun.spawn(["git", ...args])`), `jobs.ts:2744` (`git ls-files`), `jobs.ts:3107` (`git ls-tree`).
- C16 → C16 (intra-component): `server/src/jobs/workerTurn.ts:10` imports `../edits/forgivingApplier`. That file is in `server/src/edits/`, not in this change set; D-M36-1 places it in C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, no content, name matches no component responsibility. Looks like a stray file (name is a truncated `workerTurn.ts`); not committed. |
| `reports/M51 series audit.md` | Untracked report document; not system code, no component responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document; not system code. |
| `reports/linkedin-graphic-src/` | Untracked directory of report graphics; not system code. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked report media; not system code. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked report media; not system code. |
| `reports/linkedin-self-fixing-loop.png` | Untracked report media; not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes directory; not system code. |

## Claim vs Observation

- C16 is claimed and the diff contains it (25 committed files, all under `server/src/jobs/` and `server/fixtures/`).
- C9 is observed (untracked `server/scripts/e2e-runner-package.test.ts`) but was not claimed. This file is outside the M63zzzzaa commit range and was not committed.
- Documentation note, not counted as a mismatch: `architecture.md` `## Components` lists C1 to C15 only. C16 appears in the decision records (D-M36-1 and later) and not in the Components list.
- Attribution count: 26 of 34 change-set entries attributed (25 committed plus the untracked e2e test); 8 unmapped.
