# As Built — M63zzzzs

Baseline: 30778512186afcebbd00797fa8fbbfd01487512b
Change source: git diff 30778512186afcebbd00797fa8fbbfd01487512b HEAD (branch m63zzzzs-plan-harness-folders, HEAD 0d1a07d0), plus `git status --porcelain` for uncommitted work. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
```

No cross-component edges. Every changed file that is attributable sits inside C16, and no changed file imports, calls or requests another component.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M), `server/src/jobs/featurePlan.ts` (M), `server/src/jobs/checkMenuCallEmpty.test.ts` (A), `server/src/jobs/featurePlanHarnessFolders.test.ts` (A), `server/fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json` (A, fixture used by the C16 test) | Yes (Architecture field: C16) |

No NEW-* components were observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | No cross-component edge in the change set. | `featurePlan.ts` imports `./featureQuestions`, `./featureStore`, `./scenarios`, `./stepLibrary`, `./provableCheckRule`, `./checkMenu`, `./createProject`, all in `server/src/jobs/` (C16). `featurePlanHarnessFolders.test.ts` imports `./featureStore`, `./featurePlan`, `./checkMenu`; `checkMenuCallEmpty.test.ts` imports `./checkMenu`, `./createProject`; both read `server/fixtures/feature-plans/` by path. No import of another component. |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. Name does not match any agreed component responsibility; no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the commit range. Responsibility (e2e runner package test) is not a C1–C16 responsibility in the architecture; not attributed. |
| `server/fixtures/plan-replies/replies/*.json` (16 files, dated 2026-11-11) | Untracked, outside the commit range. Replay fixture captures from earlier e2e runs; not evidently produced by M63zzzzs. |
| `server/fixtures/red-tests/tests/*.json` (11 files, dated 2026-11-11) | Untracked, outside the commit range. Replay fixture captures from earlier e2e runs; not evidently produced by M63zzzzs. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/` | Untracked documents and media, not code. Outside the commit range and not a component responsibility. |

## Claim vs Observation

No mismatch.

Note for the reviewer: the milestone's Evidence cites `.harness/evidence/M63zzzzs-T1-verifier.log` and `.harness/evidence/M63zzzzs-T2-verifier.log`. Those are under `.harness/` and were excluded from this record.
