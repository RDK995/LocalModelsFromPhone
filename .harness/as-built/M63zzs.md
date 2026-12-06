# As Built — M63zzs

Baseline: ff38b21eedede594c49b467512a5f96db51ad63a
Change source: git diff ff38b21eedede594c49b467512a5f96db51ad63a HEAD (committed range, 8 files, excluding `.harness/`), plus `git status --porcelain` for uncommitted files outside `.harness/` (4 entries, 7 files). HEAD at record time: 469d7a4d.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (server/scripts/, uncommitted test only)"]
  %% No component-to-component edge was found in this change set.
  %% C16 spawns cucumber-js inside a job working copy (a project folder, not a component); not drawn.
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M); `server/src/jobs/checkMenu.test.ts` (M); `server/src/jobs/checkMenuBlanks.test.ts` (A); `server/src/jobs/checkMenuJsonFunction.test.ts` (A); `server/src/jobs/checkMenuPage.test.ts` (A); `server/check-menu/typescript/ken-menu.steps.ts` (M, outside C16's listed Location, see note) | Yes |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed) | No |

Notes:
- C16's Location is recorded in D-M36-1 (`server/src/jobs/`), not in the `## Components` list, which stops at C15.
- `ken-menu.steps.ts` sits at `server/check-menu/typescript/`. It is attributed to C16 because `server/src/jobs/checkMenu.ts` (line 237) reads it as the TypeScript check-menu step file (`menuStepFileContent`, line 246-248), and the menu is C16's responsibility. Its path is not under C16's Location.
- C9 is attributed from the file's path and header only. Its header names M63zx and FR144; it is in `server/scripts/` where D-M63zi-1 and D-M63zs-1 place C9-role test tooling. It was not committed in the baseline..HEAD range.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| (none between components) | | | No file in the change set imports, calls, or requests another agreed component. |

Non-component crossings noted for context, not drawn:

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 `checkMenuPage.test.ts`, `checkMenuJsonFunction.test.ts` | Job working copy (project folder; not a component) | Spawns `bun --bun node_modules/.bin/cucumber-js features/job.feature` with `cwd` set to the copied project | `server/src/jobs/checkMenuPage.test.ts:55`, `server/src/jobs/checkMenuJsonFunction.test.ts:33` |
| C16 `checkMenuPage.test.ts` | `server/node_modules/react`, `server/node_modules/react-dom` (not a component) | Symlinks the server's React packages into the test project's `node_modules` | `server/src/jobs/checkMenuPage.test.ts:41`, `:122`, `:127` |

Internal (same-component) imports, listed for completeness, not edges:
- `checkMenu.ts` imports `./packageInstall` (line 11) and `./scenarios` (line 12), both pre-existing C16 files not in this change set.
- `checkMenuBlanks.test.ts`, `checkMenuPage.test.ts`, `checkMenuJsonFunction.test.ts`, `checkMenu.test.ts` import `./checkMenu`; the last three also import `./createProject`; `checkMenu.test.ts` imports `./redGate` and `./scenarios`.
- `e2e-runner-package.test.ts` imports `./e2e-runner` (C9, pre-existing, unchanged in this range).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/package.json` (M) | Server-wide dependency manifest. Adds `react` and `react-dom` 19.2.3 as devDependencies. No agreed component's responsibility covers the manifest itself. The React packages are used by `checkMenuPage.test.ts` (C16 test), which is the only in-change-set consumer found. |
| `server/bun.lock` (A) | Lockfile generated for the `server/package.json` change above. No component responsibility. |
| `reports/M51 series audit.md` (untracked) | Markdown report outside the system's source folders. No component responsibility. Not part of the committed range. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report outside the system's source folders. No component responsibility. Not part of the committed range. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Research note. No component responsibility. Not part of the committed range. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Research note. No component responsibility. Not part of the committed range. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Research note. No component responsibility. Not part of the committed range. |

## Claim vs Observation

- Claimed `C16`: observed. The committed diff contains files constituting C16's menu and check code under `server/src/jobs/`, plus `server/check-menu/typescript/ken-menu.steps.ts` at a path outside C16's recorded Location.
- Observed `C9` (uncommitted `server/scripts/e2e-runner-package.test.ts`): not claimed.
- Claimed components not found in the diff: none.
- Edges claimed versus drawn: no edge was claimed in the input, and none was found between components.
