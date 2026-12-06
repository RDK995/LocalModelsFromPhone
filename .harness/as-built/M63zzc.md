# As Built — M63zzc

Baseline: 6de1e25f20865deee9ed5e3f90caf284ff47a20c
Change source: git diff 6de1e25f20865deee9ed5e3f90caf284ff47a20c HEAD, plus git status --porcelain for uncommitted files (none of which are under .harness/)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (test script, context)"]
```

No edge is drawn: no import, call, spawn or request in the change set crosses from one component's files into another's. See Edges Observed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (committed, modified); `server/src/jobs/stepDefinitions.ts` (committed, modified); `server/src/jobs/stepDefinitions.test.ts` (committed, modified) | Yes |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted) | No |

Attribution basis:
- C16: all three files are in `server/src/jobs/`, the C16 Location. `jobs.ts` is the `JobService` lifecycle; `stepDefinitions.ts` holds the step-definition request, step matching and step-file check feedback that `jobs.ts` calls (new imports `unmatchedStepsReason`, `stepFileChecksReason`).
- C9: the file is Mac-side test tooling in `server/scripts/`. The role is assigned to C9 by D-M63zs-1 and D-M63zi-1 in `architecture.md` Deviations, not by C9's own Location line (`ops/`). Its header cites M63zx / FR144 / AC142, not M63zzc. It imports `./e2e-runner` and runs a loopback stub; it contacts no real server.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None observed across a component boundary | `jobs.ts` imports `./stepDefinitions`, `./stepReview`, `./stepFileChecks`, `./stepParameters`, `./stepTraps` etc. (all inside C16). `e2e-runner-package.test.ts` imports only `./e2e-runner` (inside C9). The change set adds no `fetch`, route string, spawn or cross-folder import. |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown report. Documentation, not code in any agreed component's Location. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report. Documentation, not code in any agreed component's Location. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Documentation, not code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Documentation, not code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Documentation, not code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Documentation, not code. |

Files attributed: 4 of 10 (3 committed, 1 untracked code file, 6 untracked documents unmapped).

## Claim vs Observation

- C9 observed (`server/scripts/e2e-runner-package.test.ts`, untracked) and not listed in the milestone's Claimed Components (C16 only).
