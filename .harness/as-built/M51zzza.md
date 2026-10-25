# As Built — M51zzza

Baseline: ce8183c66ee8da1482886efb48bca9c48c7dc5a2
Change source: git diff ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD (plus `git status --porcelain` for uncommitted entries outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, unchanged)"]
  C1 -->|"Project list via client.listProjects() → Project[] for filter row and New job choices"| C2
```

Intra-component import (not drawn, not a boundary crossing): `mobile/src/app/jobs.tsx` → `mobile/src/ui/jobsProjectFilter.ts` (`import {...} from "@/ui/jobsProjectFilter"`, jobs.tsx line 39).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/jobs.tsx` (M), `mobile/src/ui/jobsProjectFilter.ts` (A), `mobile/src/ui/jobsProjectFilter.test.ts` (A), `mobile/src/app-routing/jobsProjectFilter.structure.test.ts` (A) | Yes (listed in Claimed Components) |
| C2 | App server client (context only) | none changed; `client.listProjects()` call at `mobile/src/app/jobs.tsx` line 90 is pre-existing and read by the changed `.then` handler | Yes, as a dependency of C1 in the architecture; not in this milestone's Claimed Components |

No `NEW-*` component was observed. The milestone's new code (a project filter row, a pure filter module, and its tests) is the Jobs screen's own responsibility, which the architecture assigns to C1.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Project list (`Project[]`) read from the Mac via `listProjects()`; the milestone changes how the result is used (stored into `projects` state, then used for filter choices, job filtering, and New job project preselection) | `mobile/src/app/jobs.tsx` line 90 `.listProjects()` (unchanged context line); line 92 `if (active) setProjects(list);` (added) |

Edges count: 1 boundary crossing. Intra-C1 import noted above, not counted.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`). A report document; constitutes no component responsibility. Cannot tell from the repository whether it belongs to this milestone. |
| `reports/Model roles and upgrade options.md` | Untracked. A report document; constitutes no component responsibility. Cannot tell from the repository whether it belongs to this milestone. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked. Research note; constitutes no component responsibility. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked. Research note; constitutes no component responsibility. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked. Research note; constitutes no component responsibility. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked. Research note; constitutes no component responsibility. |

Change set size: 4 committed files (3 added, 1 modified in `git diff --name-status`) plus 6 untracked entries outside `.harness/` (2 files under `reports/`, 4 files under `research_notes/`). 4 of 10 attributed.

## Claim vs Observation

- C1 is claimed and observed (all four committed files sit under C1's responsibility).
- The architecture's C1 `Location` lists `mobile/app/` (expo-router routes). The observed route file is at `mobile/src/app/jobs.tsx`. The new UI and logic files are at `mobile/src/ui/`, which matches the Location.
- The architecture's C1 `Realises` list does not contain FR90. The milestone's `jobs.tsx` header comment and `jobsProjectFilter.ts` both cite FR90 as realised here.
- C2 is not in this milestone's Claimed Components and has no changed files; it is recorded only because the changed code consumes its existing call.
