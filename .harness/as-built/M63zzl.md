# As Built — M63zzl

Baseline: 9ab1ecd184eb899aff24ebd93422ed462ac32ede
Change source: git diff 9ab1ecd184eb899aff24ebd93422ed462ac32ede HEAD (branch m63zzl-regex-escapes-folder-values-kept-files, HEAD c2d0000a)

Commits in range (excluding `.harness/`): 5edfec39 (T1), 758fa721 (T3), e3cb3f34 (T4), f27e1b58 (T2).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test imports createServer and setValidToken (server/src/http/server)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/importCorrections.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/importCorrectionsFolderValues.test.ts` (A), `server/src/jobs/importCorrectionsRegexEscapes.test.ts` (A), `server/src/http/jobsKeptPreviousStepFile.test.ts` (A, test of C16 job step-file retry behaviour, located in C4's folder) | Yes (Architecture field: C16). Note: C16 is not in the `## Components` section of `.harness/architecture.md` (that section ends at C15); it is defined by deviation record D-M36-1 with location `server/src/jobs/`. |

No `NEW-*` components were observed. The changes are behaviour changes to existing C16 code paths: a new correction kind (`regex_escape_doubled`) in `importCorrections.ts`, a folder-name rule replacing the `this.projectRoot` rule in `importCorrections.ts`, and a previous-check-failure rule in the step-file retry loop in `jobs.ts` (`lastCheckFailure`, `priorCheckFailure`, `step_file_kept_previous` event).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsKeptPreviousStepFile.test.ts`) | C4 (`server/src/http/server`) | Test-only: the test builds the HTTP server via `createServer` and sets a token via `setValidToken` | `server/src/http/jobsKeptPreviousStepFile.test.ts` line 6: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Internal (same component, not counted as boundary crossings): `jobs.ts` uses `correctStepFileImports` and `correctStepFileWorldValues` from `./importCorrections` (pre-existing import, line 28) and `tidyAndCheckStepFiles` from `./stepFileChecks` (pre-existing import, line 26) in the changed retry path. The new tests import `./importCorrections`, `./stepTraps` (C16) and `../jobs/createProject` (C16).

No edge from this milestone's code into C6, C7, C13, C14 or C15 was found in the change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`), not in the M63zzl commit range. Content is a M51-series audit, not M63zzl work. Not attributed. |
| `reports/Model roles and upgrade options.md` | Untracked, not in the M63zzl commit range. Subject does not relate to the M63zzl change. Not attributed. |
| `research_notes/Model roles and upgrade options/` (directory: claude_tier_routing.md, job_model_candidates.md, review_chat_research_models.md, runtime_reliability_levers.md, and others) | Untracked, not in the M63zzl commit range. Research notes, not code. Not attributed. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the M63zzl commit range. Its header says "M63zx / FR144 / AC142", a different milestone. Would fall under C9 (test tooling in `server/scripts/`) if it belonged to this milestone; not attributed here. |

Files attributed: 5 of 9 (5 committed in the range; 4 uncommitted and untracked outside the range, listed above).

## Claim vs Observation

- Claimed `C16`: the diff contains files that constitute C16 (`server/src/jobs/`), so the claim is matched by observation.
- Observed `C4` as a boundary crossing is a test-only import from the test file; C4 is not claimed by this milestone and its code was not changed (no file under `server/src/http/` other than the new test file appears in the diff).
- Uncommitted untracked files exist outside the milestone commit range (see Unmapped Files). They were not attributed to M63zzl.
