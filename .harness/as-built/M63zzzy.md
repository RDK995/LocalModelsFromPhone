# As Built — M63zzzy

Baseline: baef7139df5ec7c08c2f25f08888f8c79b4391d6
Change source: git diff baef7139df5ec7c08c2f25f08888f8c79b4391d6 HEAD (committed range, 2 files), plus `git status --porcelain` for uncommitted non-`.harness/` work (8 entries; see Unmapped Files and Components Observed)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  NEW1["NEW-e2e-runner-tests (unplanned, uncommitted)"]
  CTX1["server/scripts/e2e-runner.ts (pre-existing, context, not in change set)"]
  NEW1 -->|"imports ./e2e-runner (runFeature, packageAnswerFor)"| CTX1
```

Note: `C16` has no edge to another component. Its two changed files import only each other and the same folder's `./taskGuards` and `./taskPlan`, which are also C16 (intra-component, not drawn). The test file reads fixture JSON under `server/fixtures/red-tests/tests/` by file path; that is a file read, not a component edge, so it is not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/redTestShape.ts` (modified, committed); `server/src/jobs/redTestShapeDotSlash.test.ts` (added, committed) | Yes (milestone Architecture field lists C16) |
| NEW-e2e-runner-tests | E2E runner package-request test (test tooling for the e2e runner) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in baseline..HEAD) | No |

C16 identification: both files are in `server/src/jobs/`, the location given for C16 in the decision record D-M36-1 (`architecture.md` line 668). C16 is not listed in the `## Components` section, which ends at C15; its agreed definition is in the decision log.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-runner-tests | server/scripts/e2e-runner.ts (context) | Test imports the runner's `runFeature`, `packageAnswerFor`, and types | `server/scripts/e2e-runner-package.test.ts` line 6: `import { packageAnswerFor, runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";` |

No edge between C16 and any other component was found in the committed change set. `server/src/jobs/redTestShape.ts` imports `posix` from `"path"` (line 9, Node standard library), `./taskGuards` (line 10) and `./taskPlan` (line 11); the two local imports are C16 files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document; no system responsibility; not in baseline..HEAD |
| `reports/Model roles and upgrade options.md` | Untracked report document; no system responsibility; not in baseline..HEAD |
| `reports/linkedin-graphic-src/` (directory) | Untracked graphic source for a report; no system responsibility |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file; no system responsibility |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file; no system responsibility |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file; no system responsibility |
| `research_notes/Model roles and upgrade options/` (directory) | Untracked research notes; no code, no component responsibility |

Counts: change set = 10 entries (2 committed, 8 untracked non-`.harness/`). Attributed = 3 of 10 (the two committed files and `server/scripts/e2e-runner-package.test.ts`). Unmapped = 7 of 10.

## Claim vs Observation

- Claimed C16 is present in the diff: `server/src/jobs/redTestShape.ts` (modified) and `server/src/jobs/redTestShapeDotSlash.test.ts` (added). Matches the milestone's Architecture field.
- Observed NEW-e2e-runner-tests is not claimed by the milestone. Its file is untracked, outside the baseline..HEAD commit range, and its header comment names M63zx, not M63zzzy.
- Pre-existing `server/scripts/e2e-runner.ts` is context only; it is not in the change set and not a component named in the milestone.
