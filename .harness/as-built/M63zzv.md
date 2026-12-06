# As Built — M63zzv

Baseline: cc7860c1f2cd3c5ddb0eb1ef8407acd3169d1fc0
Change source: git diff cc7860c1f2cd3c5ddb0eb1ef8407acd3169d1fc0 HEAD (branch m63zzv-python-check-menu), plus git status --porcelain for uncommitted work outside .harness/

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  NEWCM["NEW-check-menu (unplanned)"]
  C9["C9 — Mac ops tooling (uncommitted test file only)"]
  C16 -->|"jobs.ts:57 and featurePlan.ts:12 import checkMenu.ts (menuFor, menuStepFileContent, menuStepFilePath, checkMenuProposal)"| NEWCM
  NEWCM -->|"checkMenu.ts imports scenarios.ts (checkProposal, patternRegex)"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts (M); server/src/jobs/featurePlan.ts (M); server/src/http/jobsCheckMenuGate.test.ts (M); server/src/http/jobsPythonCheckMenu.test.ts (A); server/src/http/featuresPythonCheckMenu.test.ts (A) | Yes (claimed as C16) |
| NEW-check-menu (unplanned) | Python and TypeScript check menu: the menu of pre-written step patterns a job's proposed checks are matched against, and the menu step files copied into a job's project | server/check-menu/python/ken_menu_steps.py (A); server/src/jobs/checkMenu.ts (M); server/src/jobs/checkMenu.test.ts (M); server/src/jobs/checkMenuPython.test.ts (A); server/src/jobs/checkMenuPythonProposal.test.ts (A) | No |
| C9 | Mac ops tooling (test tooling under server/scripts/) | server/scripts/e2e-runner-package.test.ts (untracked, uncommitted) | No |

Notes on attribution:
- NEW-check-menu sits in C16's folder (`server/src/jobs/`) but the check-menu responsibility is not named in C16's agreed Responsibility text in architecture.md (D-M36-1 and the later D-records checked; no occurrence of "menu" or "FR16x" in architecture.md outside the 600-700 D-record range, and none in the Components section). It is therefore recorded as a provisional new component rather than as C16.
- server/src/http/*.test.ts files exercise C4 routes and C16 code; they are attributed to C16 because the behaviour they assert is job and feature lifecycle behaviour. C4 production files are not in the change set.
- server/scripts/e2e-runner-package.test.ts is uncommitted. Its header states M63zx / FR144 / AC142, not M63zzv. It is included because git status shows it and the record rule counts uncommitted work. It is attributed to C9 by path (server/scripts/ is recorded as C9 test tooling by D-M63zi-1 and D-M63zs-1).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (jobs.ts) | NEW-check-menu | Imports the check-menu functions and the menu step file content and path | server/src/jobs/jobs.ts line 57: `import { checkMenuBlock, checkMenuProposal, menuFor, menuProposalSchema, menuStepFilePath, menuStepFileContent, offeredPhrases, type MenuEntry } from "./checkMenu";` (the import line changed in this milestone, the import itself is in the committed diff) |
| C16 (featurePlan.ts) | NEW-check-menu | Imports checkMenuBlock, checkMenuProposal, menuFor and related functions | server/src/jobs/featurePlan.ts line 12: `import { checkMenuBlock, checkMenuProposal, menuFor, menuProposalSchema, offeredPhrases, type MenuCommands, type MenuEntry } from "./checkMenu";` |
| NEW-check-menu (checkMenu.ts) | C16 (scenarios.ts) | Imports the proposal check rules that the menu check reuses | server/src/jobs/checkMenu.ts: `import { checkProposal, MAX_SCENARIOS, patternRegex, placeholderCount, type LibraryEntry, type Proposal, type Step } from "./scenarios";` |

Not drawn (recorded for the reviewer, not counted as component edges):
- C16 (jobs.ts ~line 2343-2350) writes the menu step file (`menuStepFileContent` result) into the job's project folder at `menuStepFilePath(language)` with `writeFileSync`. The project folder is not an agreed component.
- C16 (jobs.ts ~line 2393) calls `runRedGate` from `server/src/jobs/redGate.ts`, a C16 file not changed in this milestone. The Python run itself (`uv run behave`) appears only in the test files (server/src/jobs/checkMenuPython.test.ts) in this milestone's diff.
- NEW-check-menu (checkMenu.ts lines 439 and 458) reads `server/check-menu/python/ken_menu_steps.py` with `readFileSync`. The file is the component's own.
- Test-only imports: server/src/http/featuresPythonCheckMenu.test.ts imports createServer (C4), FeatureStore, GenerationManager (C6), ModelManager (C5), OllamaClient (C7) and `startFakeOllama` from `server/scripts/fake-ollama`. These are test wiring, not production edges.
- C9 (server/scripts/e2e-runner-package.test.ts) imports `./e2e-runner` in the same folder. No edge to C16 or NEW-check-menu.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked Markdown document under reports/. Not system code and no agreed component covers reports. |
| reports/Model roles and upgrade options.md | Untracked Markdown document under reports/. Not system code and no agreed component covers reports. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked research note. Not system code and no agreed component covers research notes. |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Untracked research note. Not system code and no agreed component covers research notes. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Untracked research note. Not system code and no agreed component covers research notes. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Untracked research note. Not system code and no agreed component covers research notes. |

Counts: change set 17 files (10 committed under the diff range, 7 untracked outside .harness/). 11 attributed, 6 unmapped.

## Claim vs Observation

- Claimed C16: the diff contains C16 files (server/src/jobs/jobs.ts, server/src/jobs/featurePlan.ts and the job and feature test files). Matched.
- Observed NEW-check-menu, not claimed. Its files are server/check-menu/python/ken_menu_steps.py, server/src/jobs/checkMenu.ts, server/src/jobs/checkMenu.test.ts, server/src/jobs/checkMenuPython.test.ts and server/src/jobs/checkMenuPythonProposal.test.ts. The Python menu is the milestone's main subject according to its committed commit messages, but the architecture does not name the check menu anywhere.
- Observed C9 test file, not claimed and not committed. server/scripts/e2e-runner-package.test.ts (untracked) is recorded under M63zx in its own header.
- Untracked reports/ and research_notes/ files are not attributed (see Unmapped Files).
- C16's agreed Responsibility text (architecture.md, D-M36-1) does not name the check menu; the check-menu code sits inside C16's Location but is recorded as NEW-check-menu for that reason.
