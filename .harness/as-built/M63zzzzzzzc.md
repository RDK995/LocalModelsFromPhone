# As Built — M63zzzzzzzc

Baseline: 9f66a60f73557bc2ce6884607dd56267509ad192
Change source: git diff 9f66a60f73557bc2ce6884607dd56267509ad192 HEAD (committed range, `.harness/` excluded), plus `git status --porcelain` for uncommitted work.
HEAD at record time: b3740aec

Commits in range: 75b0d237 (T1 tests), 17b9404e (T2 job page + helper), b3740aec (implementation complete, set REVIEW).

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (claimed, untouched; context)"]
  NEWT["NEW-shared-api-types (not in architecture; context)"]
  C1 -->|"loadJob / createAPIClient (pre-existing import, unchanged by this milestone)"| C2
  C1 -->|"type-only imports of FeatureView, JobView"| NEWT
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (modified); `mobile/src/ui/jobGettingReady.ts` (new); `mobile/src/ui/jobGettingReady.test.ts` (new); `mobile/src/ui/featureGettingReadyRow.test.ts` (new); `mobile/src/app-routing/jobGettingReady.structure.test.ts` (new) | Yes (C1 claimed) |
| C2 | App server client (context only) | none changed in this milestone | Yes (C2 claimed; no C2 file in diff) |
| NEW-shared-api-types | Shared API type definitions at repo `shared/api` (context only; read, not changed) | none changed | No (not an agreed component) |

Responsibility notes for C1 files:
- `jobGettingReady.ts`: pure helper; decides the job page's Getting ready line (fitting vs waiting for the Mac), elapsed time, feature id, and hides Delete while `state === "getting_ready"`. Imports `canDelete` from `./jobDelete` and `formatElapsed` from `./jobsScreen` (both pre-existing C1 files).
- `job/[id].tsx`: job route; imports the helper and renders the Getting ready section with `testID`s `job-getting-ready-line`, `job-getting-ready-elapsed`, `job-getting-ready-feature-link`.
- The three test files cover the helper, the feature-row / Features card / Jobs tab "Getting ready" label (T1 added tests only; the label comes from pre-existing `jobsScreen.ts` and `featureCards.ts`, neither changed), and the job-page structure.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 (`mobile/src/app/job/[id].tsx`) | C1 (`mobile/src/ui/jobGettingReady.ts`) | Internal to C1; not a component boundary. Calls `gettingReadyView(...)` and `canDeleteOnJobPage` | `job/[id].tsx` line 90 import; line 321 `gettingReadyView(job, tryFeature, new Date())` |
| C1 (`mobile/src/ui/jobGettingReady.ts`) | NEW-shared-api-types | Type-only imports of `FeatureView`, `JobView` (no runtime call) | `jobGettingReady.ts` line 7 `import type { FeatureView, JobView } from "@shared/api"`; `tsconfig` path `@shared/*` → `../shared/*` |
| C1 (`mobile/src/app/job/[id].tsx`) | C2 (context, pre-existing) | Pre-existing imports of the API client and job loader; this milestone adds no new call to C2 | `job/[id].tsx` lines 31-32 `getToken`, `createAPIClient` imports; line 88 `loadJob` import (all in baseline) |

No new C1 → C2 call is introduced by the milestone's added lines. No edge from C2 or C3 appears in the milestone diff.

## Unmapped Files

Uncommitted (`git status --porcelain`, `.harness/` excluded): 143 untracked paths, none under `mobile/`. No tracked file is modified outside the five committed files above.

| File | Why it could not be attributed |
| --- | --- |
| `server/fixtures/plan-replies/**` (≈ 60 files) and `server/fixtures/red-tests/**` (≈ 67 files) — 127 paths total | Uncommitted test fixture recordings whose names carry 2026-11 timestamps; they do not constitute any agreed component's responsibility for this milestone (C1/C2). Not attributed to any component; not verified individually as predating the baseline. |
| `server/src/jobs/orkerTurn.ts` | Uncommitted server source file; not read, so its responsibility is unknown. Not part of the milestone's mobile work. |
| `server/scripts/e2e-runner-package.test.ts` | Uncommitted server test script; not C1 or C2. Contents not read. |
| `reports/**` (8 paths: `M51 series audit.md`, `Model roles and upgrade options.md`, `linkedin-graphic-src/` (5), `linkedin-self-fixing-loop.{gif,mp4,png}`) and `research_notes/Model roles and upgrade options/` (4) | Uncommitted documents and media outside any component location. Not product code for this milestone. |

## Claim vs Observation

- C2 (App server client) is in the milestone's Architecture claim, but no file under `mobile/src/api/` (its agreed Location) or any other C2 responsibility file is in the committed change set or the uncommitted set. Observed: C2 not built in this milestone.
- C1 location: the architecture's C1 Location is `mobile/app/` and `mobile/src/ui/`. The job route changed here is at `mobile/src/app/job/[id].tsx`. Same component (expo-router job screen), different path than the Location line states.
- The feature-row "Getting ready" label (FR263 (1)) is covered by a new test file only; the commit message states no source change was made for it. No C1 source file for the feature row is in the diff.
- No observed component is absent from the claim (C1 is claimed and observed; no NEW-* component was required to attribute the committed files).
