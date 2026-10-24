# As Built — M51zzt

Baseline: 712a7a7bc0e8fe35e5d0f5c533d2998d45fd5ac2
Change source: git diff 712a7a7 HEAD (branch m51zzt-known-trap-check; `.harness/` excluded)

Milestone title (from milestones.md): known-trap check (FR88), traps (1) to (5) handled in `server/src/jobs/stepTraps.ts`.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9) — pre-existing"| C6
  C16 -->|"type imports OllamaChatRequest/Response (jobs.ts:10) — pre-existing"| C7
  C16 -->|"test-only: createServer (jobsStepTraps*.test.ts:5)"| C4
```

No new component was observed. The known-trap check is a new module inside C16 (see Components Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/stepParameters.ts` (M), `server/src/jobs/stepTraps.ts` (A), `server/src/jobs/stepTraps.test.ts` (A), `server/src/http/jobsStepDefinitionReview.test.ts` (M), `server/src/http/jobsStepTraps.test.ts` (A), `server/src/http/jobsStepTrapsAttribute.test.ts` (A), `server/src/http/jobsStepTrapsState.test.ts` (A), `server/src/http/jobsStepTrapReplay05.test.ts` (A) | Yes — claimed as `C16 (jobs and projects, D-M36-1)`. Note: C16 has no entry under `## Components` (which stops at C15); its definition is only in D-M36-1. |
| C4 | Server HTTP layer | none changed (context only: imported by test files) | Not claimed by this milestone (pre-existing component, context) |
| C6 | Generation manager | none changed (context only: type import from jobs.ts) | Not claimed by this milestone (pre-existing, context) |
| C7 | Ollama client | none changed (context only: type import from jobs.ts) | Not claimed by this milestone (pre-existing, context) |

Attribution notes:
- The five `server/src/http/jobsStep*.test.ts` files sit under C4's Location (`server/src/http/`), but they test the job step-definition path (they import `createProject` from `../jobs/createProject` and drive jobs through `createServer`). They are attributed to C16 by responsibility.
- `stepTraps.ts` is attributed to C16 as a module, not as a new component. It is called only from `jobs.ts` inside the job attempt loop (`findStepTraps`, `stepTrapReason`). The architecture does not name the known-trap check anywhere (no FR88, no `stepTraps` in `architecture.md`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/jobs.ts`) | C6 (`server/src/generations/manager`) | Type-only import of `OllamaChatClient`. Pre-existing; not added by this change set. | `server/src/jobs/jobs.ts:9` |
| C16 (`server/src/jobs/jobs.ts`) | C7 (`server/src/ollama/client`) | Type-only import of `OllamaChatRequest`, `OllamaChatResponse`. Pre-existing; not added by this change set. | `server/src/jobs/jobs.ts:10` |
| C16 tests (`server/src/http/jobsStepTraps*.test.ts`, `jobsStepTrapReplay05.test.ts`) | C4 (`server/src/http/server`) | Test code calls `createServer` and `setValidToken` to drive the server. Test-only; no runtime edge. New in this change set. | `jobsStepTraps.test.ts:5` (same line in the other four test files) |

Intra-component imports (not boundary crossings, not drawn): `jobs.ts` → `./stepTraps` (line 27) and `./stepParameters`; `stepTraps.ts` → `./scenarios` (line 12); `stepParameters.ts` → `./scenarios` (line 9). Inside C16 only.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`). A report document; no runtime responsibility of any component. |
| `reports/Model roles and upgrade options.md` | Untracked. A report document; no runtime responsibility of any component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked. Research note; no runtime responsibility. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked. Research note; no runtime responsibility. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked. Research note; no runtime responsibility. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked. Research note; no runtime responsibility. |

Counts: 9 committed files in `git diff 712a7a7 HEAD` (excluding `.harness/`), all attributed to C16. 6 untracked non-`.harness/` paths listed above. Total 15, attributed 9.

Tracked source files show no uncommitted change (`git status --porcelain` shows only untracked paths; `.harness/` untracked files are excluded).

## Claim vs Observation

- `Claimed Components` = `C16 (jobs and projects, D-M36-1)`. Observed: C16 files are in the diff. Claim matched.
- The C16 definition in D-M36-1 lists its responsibilities as the projects registry, starter kits, worktrees, approved commands and the job lifecycle "(FR65-FR77)", and says it realises FR63-FR77. This milestone's code implements FR88 (per the `stepTraps.ts` header and milestones.md "Owns: FR88"). FR88 is not in C16's Realises list in D-M36-1, and FR88 does not appear in `architecture.md`.
- The known-trap check (`stepTraps.ts`, 462 lines) is not named in `architecture.md`. It is attributed to C16 here as a module within the job lifecycle; it is not a separate component.
- The five new/changed test files under `server/src/http/` sit at a C4 location but test C16 behaviour. Attributed to C16.
- Untracked files outside `.harness/` (6 paths, see Unmapped) were present in the working tree at record time. They are not components.
