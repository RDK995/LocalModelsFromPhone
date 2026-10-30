# As Built — M63zc

Baseline: fe96e0c16543039ef2c9bae3ca3c2fb3c314a57d
Change source: git diff fe96e0c16543039ef2c9bae3ca3c2fb3c314a57d HEAD (branch m63zc-check-layout-feature-screens, HEAD b38e162a), plus `git status --porcelain` for uncommitted work

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens (all 12 changed code files)"]
```

No cross-component edge is observed in this milestone. All changed code files sit under C1 and import only from other C1 files or from the shared look module. The internal imports are listed below for reference.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/feature/[id].tsx`, `mobile/src/ui/CheckStepsText.tsx`, `mobile/src/ui/stepKeywords.ts`, `mobile/src/ui/look.ts`, `mobile/src/app-routing/checkBox.structure.test.ts`, `mobile/src/app-routing/featureCheckLayout.structure.test.ts`, `mobile/src/app-routing/featureJobChecksFeature.structure.test.ts`, `mobile/src/ui/checkBox.test.ts`, `mobile/src/ui/look.test.ts`, `mobile/src/ui/lookDirectionD.test.ts`, `mobile/src/ui/stepAndColour.test.ts`, `mobile/src/ui/stepKeywords.test.ts` | Yes |

Notes on C1 placement:
- `mobile/src/app/feature/[id].tsx` sits under `mobile/src/app/`, not under the `mobile/app/` path that C1's Location line names. It is the feature screen, which is C1's responsibility, so it is attributed to C1.
- `CheckStepsText.tsx` already existed before this milestone (it exported `CheckText`). This milestone adds the check box, `SectionLabel`, `STEP_WORD_COLUMN_WIDTH`, `STEP_TEXT_OPACITY` and `JOB_DETAIL_OPACITY` to it. No new component file was created for the check box.
- `look.ts` and `stepKeywords.ts` are theme and step-keyword colour code under `mobile/src/ui/`, which is C1's Location.

## Edges Observed

Cross-component edges: 0.

Internal imports within C1 (for reference, not component boundaries):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| `mobile/src/app/feature/[id].tsx` | `mobile/src/ui/CheckStepsText.tsx` | `CheckText`, `JOB_DETAIL_OPACITY`, `SectionLabel` | line 26 `import { CheckText, JOB_DETAIL_OPACITY, SectionLabel } from "@/ui/CheckStepsText"` |
| `mobile/src/ui/CheckStepsText.tsx` | `mobile/src/ui/stepKeywords.ts` | `checkLines`, `checkStepRow`, `stepKeywordColour`, `stepLineParts` | line 4 of CheckStepsText.tsx |
| `mobile/src/ui/CheckStepsText.tsx` | `mobile/src/ui/look.ts` | `Look` type | line 3 of CheckStepsText.tsx |
| `mobile/src/ui/stepKeywords.ts` | `mobile/src/ui/look.ts` | `Look` type | line 1 of stepKeywords.ts |
| `mobile/src/ui/checkBox.test.ts` | `mobile/src/ui/stepKeywords.ts`, `mobile/src/ui/look.ts` | `checkLines`, `checkStepRow`, `chatLook` | lines 2–3 of checkBox.test.ts |
| `mobile/src/app-routing/featureCheckLayout.structure.test.ts` | `mobile/src/ui/CheckStepsText.tsx` | source-text assertion on the import of `SectionLabel`, `JOB_DETAIL_OPACITY` | lines 21 and 57 (regex on file contents, not a runtime import) |

Files in the feature screen that already imported C1 modules (`@/ui/useLook`, `@/ui/featureJobChecks`, `@/ui/featurePlan`, `@/ui/jobsScreen`, etc.) are unchanged in this milestone. Imports from `@/api/*` (C2) and `@/store/*` (C3) and from `@shared/api` also appear in `[id].tsx`, but those lines are not in this milestone's diff. They are context, not observed edges of this milestone.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`). Not in the committed diff. A report document, not system code. Contents not opened. |
| `reports/Model roles and upgrade options.md` | Untracked (`git status --porcelain`). Not in the committed diff. A report document, not system code. Contents not opened. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (`git status --porcelain`). Not in the committed diff. Research notes, not system code. Contents not opened. |

## Claim vs Observation

- C1 is claimed and observed. Its changes in this milestone are UI-only: check boxes, the `CHECKS · n` label, theme role `stepAnd`, and job-title weight on the feature and plan-approval screens.
- No other component was claimed for this milestone or observed in it.
- The `Claimed Components` input is C1 only. The diff contains no change to C2 through C15.
- Path note only (not a component mismatch): C1's Location names `mobile/app/` and `mobile/src/ui/`. The changed feature screen is at `mobile/src/app/feature/[id].tsx`.
