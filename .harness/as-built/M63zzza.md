# As Built — M63zzza

Baseline: b457c1fb8bbc5562c5288b2f303865cc8a39cfbe
Change source: git diff b457c1fb8bbc5562c5288b2f303865cc8a39cfbe HEAD (committed, 3 files), plus git status --porcelain (uncommitted, 7 files; `.harness/` excluded throughout)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (server/scripts/, test tooling)"]
```

No edge is drawn. Inside the change set, `taskPlan.ts` imports `isTestFile, JS_TS_EXTS` from `./taskGuards` (line 8) and both test files import from `./taskGuards` / `./taskPlan` or `./e2e-runner`. All of these are within one component, so none crosses a boundary. `taskGuards.ts` imports only `crypto`, `fs` and `path`. `e2e-runner-package.test.ts` talks to a stub server it starts itself on a loopback port, so it does not reach C4 or C16 in code.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/taskGuards.ts` (M), `server/src/jobs/taskPlan.ts` (M), `server/src/jobs/taskGuardsTestFileExt.test.ts` (A) | Yes |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, per D-M63zs-1 and D-M63zi-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, see note) | No |

Note on C16: the Components section of `.harness/architecture.md` lists C1–C15 only. C16 is defined in `## Deviations` as D-M36-1 ("New server component C16 (jobs and projects)", Location `server/src/jobs/`).

Note on C9 file: `e2e-runner-package.test.ts` is untracked. Its header comment names M63zx / FR144 / AC142, not M63zzza. It is included because `git status --porcelain` lists it inside the change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None observed | No import, call, spawn or request crosses from one component to another within this change set |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown report at repository root. It is documentation, not code of any agreed component, and its link to this milestone is not evident from the file. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report at repository root. Same reason as above. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Documentation, not code of any agreed component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Same reason. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Same reason. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Same reason. |

## Claim vs Observation

- Claimed `C16` is present in the committed diff (`server/src/jobs/`).
- Observed `C9` (uncommitted `server/scripts/e2e-runner-package.test.ts`) was not claimed.
- Uncommitted work exists in the change set (7 files). The milestone's commit range does not contain it.
