# As Built — M63zzzx

Baseline: 8f7aef6bde0a2d0d302d6780dab2ae958aea3efe
Change source: git diff 8f7aef6bde0a2d0d302d6780dab2ae958aea3efe HEAD (HEAD 85f0c310), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
```

No edge crosses a component boundary in this milestone's change set. The two committed files import only from `server/src/jobs/` (`taskGuards`, and the test imports `planAccept`, `planReplay`, `allowList`, `createProject`, all inside C16). The one uncommitted test file imports only `./e2e-runner` in `server/scripts/`, which is not a component observed in this milestone.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined by D-M36-1) | `server/src/jobs/taskPlan.ts` (modified); `server/src/jobs/taskPlanTestOnlyRedGreen.test.ts` (added) | Yes |

Notes on C16:
- The `## Components` section of `.harness/architecture.md` ends at C15. C16 is defined in the `## Deviations` section by D-M36-1 (and extended by D-M53-1, D-M54-1, D-M55-1, D-M57-1, D-M58-1, D-M63zh-1, D-M63zi-1, which all cite it).
- `taskPlan.ts` is a plan-validation rule for red/green jobs (the test-file requirement in `validatePlan`). It sits in the job folder that D-M36-1 gives C16 (job lifecycle and job code). Attributed on location and responsibility.

## Edges Observed

None. No import, call, spawn or request crosses from C16 to any other component in this milestone's change set.

Evidence checked:
- `server/src/jobs/taskPlan.ts` lines 6-8: imports from `fs`, `path`, and `./taskGuards` (same folder).
- `server/src/jobs/taskPlan.ts` line 199: uses `isTestFile`, defined at `server/src/jobs/taskGuards.ts:52` (same folder).
- `server/src/jobs/taskPlanTestOnlyRedGreen.test.ts` lines 1-8: imports from `bun:test`, `path`, and `./taskPlan`, `./planAccept`, `./planReplay`, `./allowList`, `./createProject` (all same folder). It also reads fixtures from `../../fixtures/plan-replies/replies`, which is a file read, not a component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked) | Not in the milestone's commits. Its header cites M63zx / FR144 / AC142, another milestone. It tests `./e2e-runner`, which is not a component in `architecture.md`. The `server/scripts/` folder is recorded as C9 role for the test server only (D-M63zi-1), and this file's responsibility is not that one. |
| `reports/M51 series audit.md` (uncommitted, untracked) | Audit report document, not system code. No agreed component or responsibility. |
| `reports/Model roles and upgrade options.md` (uncommitted, untracked) | Analysis document, not system code. |
| `reports/linkedin-graphic-src/anim.js` (uncommitted, untracked) | Graphic source for a social-media image. Not system code. |
| `reports/linkedin-graphic-src/capture.ts` (uncommitted, untracked) | Graphic capture script for a social-media image. Not system code. |
| `reports/linkedin-graphic-src/gen4.py` (uncommitted, untracked) | Graphic generator script. Not system code. |
| `reports/linkedin-graphic-src/self-fixing-loop.html` (uncommitted, untracked) | Graphic source page. Not system code. |
| `reports/linkedin-self-fixing-loop.gif` (uncommitted, untracked) | Binary media output. Not system code. |
| `reports/linkedin-self-fixing-loop.mp4` (uncommitted, untracked) | Binary media output. Not system code. |
| `reports/linkedin-self-fixing-loop.png` (uncommitted, untracked) | Binary media output. Not system code. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (uncommitted, untracked) | Research note document. Not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (uncommitted, untracked) | Research note document. Not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (uncommitted, untracked) | Research note document. Not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (uncommitted, untracked) | Research note document. Not system code. |

## Claim vs Observation

- Claimed C16: the diff contains C16 (`server/src/jobs/taskPlan.ts`, `server/src/jobs/taskPlanTestOnlyRedGreen.test.ts`).
- Observed C16: it was claimed.
- Uncommitted work: 14 untracked files outside `.harness/` are in the working tree at this point and are not in the milestone's commits (`git status --porcelain`). They are listed under Unmapped above. Most are reports, research notes and graphic sources, not system code.
- C16 has no entry in the `## Components` section of `.harness/architecture.md` (that section ends at C15). Its definition is in D-M36-1 under `## Deviations`.
