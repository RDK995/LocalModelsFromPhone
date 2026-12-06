# As Built — M51zzu

Baseline: 8cdfeaa
Change source: git diff 8cdfeaa HEAD (branch m51zzu-send-back-keeps-replacement-and-round, HEAD 6d44709), plus git status --porcelain for uncommitted work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"tests call createServer and /v1/jobs routes (test-only)"| C4
  C16 -->|"type import OllamaChatClient from generations/manager (unchanged line)"| C6
  C16 -->|"this.ollama.chat(...) and type import from ollama/client (unchanged lines)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/jobStore.ts` (M), `server/src/jobs/worktree.ts` (M), `server/src/http/jobsLockedCheckFixRound.test.ts` (A), `server/src/http/jobsLockedCheckLibraryStep.test.ts` (A), `server/src/http/jobsLockedCheckReplay02.test.ts` (M) | Yes (Architecture field C16; defined in D-M36-1, not in the `## Components` list) |
| C4 | Server HTTP layer | not changed; context only (imported by C16 tests) | context |
| C6 | Generation manager | not changed; context only (type import in jobs.ts) | context |
| C7 | Ollama client | not changed; context only (`this.ollama.chat` in jobs.ts) | context |

Notes on the C16 files:
- The three `server/src/http/jobsLock*` test files sit under C4's location path but exercise the C16 job lifecycle (locked-check send-back, fix round, library-step replacement). They are attributed to C16 by responsibility.
- Changed behaviour in C16, by commit: `ea5cf67` (fix-round send-back keeps reviewed commits; `round_base`, `base_commit`, `fixRoundBase`, `keepRoundIfStuck`, `headCommitSync`), `54c4064` (re-apply owner-allowed library-step replacement on a rewrite; `allowedLibraryRequests`), `8e39a0c` (test edit only).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | Tests build the server with `createServer` and call `/v1/jobs`, `/v1/jobs/{id}/send-back`, `/approve`, `/stop`, `/resume`, `/library-step/allow` routes | `server/src/http/jobsLockedCheckFixRound.test.ts` line 5 (`import { createServer, ... } from "./server"`); `server/src/http/jobsLockedCheckLibraryStep.test.ts` line 6 and route strings at lines 132-152; `server/src/http/jobsLockedCheckReplay02.test.ts` line 5 and `post("/v1/jobs", ...)` line 75 |
| C16 (`jobs.ts`) | C6 (context) | Type-only import of `OllamaChatClient`; unchanged by this milestone | `server/src/jobs/jobs.ts` line 9 (`import type { OllamaChatClient } from "../generations/manager"`) |
| C16 (`jobs.ts`) | C7 (context) | Type imports and a streamed chat call to the Ollama client; the call sites are unchanged by this milestone | `server/src/jobs/jobs.ts` lines 10 and 3514 / 3528 (`this.ollama.chat(request)`) |

Internal edges not drawn (same component): `jobs.ts` imports `headCommitSync`, `resetJobBranchTo`, `commitsSince` etc. from `worktree.ts` (line 38) and `jobStore.ts` (line 14). `worktree.ts` runs `git` through `Bun.spawnSync` and `run(...)`; a subprocess, not a component, so not drawn.

No new cross-component import was added by the diff in `jobs.ts`, `jobStore.ts` or `worktree.ts`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (git status `??`), outside `.harness/` and outside the code tree; a report document, not a responsibility of any component. Not committed by this milestone. |
| `reports/Model roles and upgrade options.md` | Untracked (git status `??`); a report document, not a component responsibility. Not committed by this milestone. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (git status `??`); research note, not code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (git status `??`); research note, not code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (git status `??`); research note, not code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (git status `??`); research note, not code. |

Excluded as `.harness/` (harness record, not the system): `.harness/evidence/M51zzu-*.log`, `.harness/milestones.md`, `.harness/requirements.md`, `.harness/state.json`, `.harness/tasks/M51zzu-*.md`, and untracked `.harness/evidence/M51zzi/*/.watch-seen.json` and `.harness/evidence/M51zzu-review.log`.

Attribution count: 6 of 12 non-`.harness` paths in the change set (6 committed code and test files attributed to C16; 6 untracked documents unmapped).

## Claim vs Observation

- Claimed C16 is observed: the diff contains files that constitute C16 (job lifecycle, locked-check send-back and fix round).
- Observed components not claimed: none.
- Claimed components not observed: none.
- Record note: `architecture.md` has no entry for C16 in its `## Components` list (C1–C15 only); C16 is defined in deviation D-M36-1 only. Recorded as fact, not graded.
- Record note: FR84 and FR88 do not appear in `.harness/architecture.md` (grep). The commits cite FR67 (amended 2026-10-24), FR71, FR72 and FR84.
