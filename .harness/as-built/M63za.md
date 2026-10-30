# As Built — M63za

Baseline: a175dd3f72fbf28e304cb12ec9de1f538c3561e4
Change source: git diff a175dd3f72fbf28e304cb12ec9de1f538c3561e4 HEAD (branch m63za-theme-steps-popup-card, HEAD 7e7d6656), plus `git status --porcelain` for uncommitted files

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C1 -->|"createAPIClient, getToken, APIClient type"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | 18 committed under `mobile/src/app/` (feature/[id].tsx, job/[id].tsx, jobs.tsx), `mobile/src/ui/` (CheckStepsText.tsx, FeatureProgressPopupView.tsx, featureCards.ts, stepKeywords.ts, and tests featureCardOneTap.test.ts, featureCardWholeTap.test.ts, featureCardsLook.test.ts, stepKeywords.test.ts), and `mobile/src/app-routing/` (structure tests: featureCardOneTap, featureCardWholeTap, featureCards, featureCardsLook, featurePopupLiveOnly, featureProgressPopup, stepKeywords) | Yes (C1 is the sole claimed component) |

No `NEW-*` component was observed. `mobile/src/ui/stepKeywords.ts` and `mobile/src/ui/CheckStepsText.tsx` (step-line keyword colouring and rendering) were attributed to C1 as its UI helpers rather than to a new component.

C2 is listed as context only: the milestone's files import from it (see edges); no C2 file in the change set was modified.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 (context) | Creates an API client and reads the bearer token | `mobile/src/app/feature/[id].tsx` line 30 `import { getToken } from "@/api/secureStoreToken";` and line 31 `import { createAPIClient } from "@/api/expoFetchClient";`; `mobile/src/ui/FeatureProgressPopupView.tsx` lines 10, 12, 13 (`import type { APIClient } from "@/api/client";`, `getToken`, `createAPIClient`) |

Import-only edges within C1 (for example `featureCards.ts` importing `@/ui/featureScreen`, `@/ui/featuresList`, `@/ui/jobsScreen`) stay inside C1 and are not drawn. Structure tests read source files by path (`readFileSync` with `join`), which is a file read, not a component-to-component call, and is not drawn. No edge to C3, C4 or any server component was found in the change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (git status `??`) document outside `.harness/`; not part of any component's responsibility in the architecture, and it is not referenced by the milestone's diff. |
| `reports/Model roles and upgrade options.md` | Untracked (git status `??`) document outside `.harness/`; not a system component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked (git status `??`) research note; not a system component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked (git status `??`) research note; not a system component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked (git status `??`) research note; not a system component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked (git status `??`) research note; not a system component. |

Also noted by `git status --porcelain` and excluded as harness record: `.harness/evidence/M63za-review.log` (untracked).

Attribution count: 18 of 24 files in the change set (18 committed, 6 untracked outside `.harness/`).

## Claim vs Observation

- Claimed `C1` (Phone screens): observed in the diff, with changes under `mobile/src/app/`, `mobile/src/ui/` and `mobile/src/app-routing/`. Consistent with the claim.
- Observed `C2` only as a context target of C1 imports; no C2 file changed in this milestone. Not claimed by M63za, so no mismatch recorded for it.
- Architecture `C1` location is listed as `mobile/app/` and `mobile/src/ui/`. The milestone's app routes are at `mobile/src/app/` (not `mobile/app/`). Recorded as a path difference only.
- Architecture `C1` Realises list (FR1–FR22 subset) was not checked against the diff; this record covers components and edges only.
- Untracked files under `reports/` and `research_notes/` are present in the working tree and were not committed; they are recorded under Unmapped.
