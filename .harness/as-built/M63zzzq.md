# As Built — M63zzzq

Baseline: 6f41a70680951cf9700f3d49bc8b9381640bced6
Change source: git diff 6f41a706 HEAD (committed, 6 files) plus git status --porcelain (uncommitted, 4 entries outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C9["C9 — Mac ops tooling (e2e test runner; observed, not claimed)"]
  C4["C4 — Server HTTP layer (context)"]
  C9 -->|"POST /v1/jobs/{id}/answers"| C4
```

C16 has no edge drawn: the milestone's C16 files import only other C16 files (`./packageInstall`, `./scenarios`, `./createProject`) and read the check-menu step file by path. None of those crosses a component boundary.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M); `server/src/jobs/checkMenuBooleanAttr.test.ts` (A); `server/src/jobs/checkMenuBooleanAttrProposal.test.ts` (A); `server/check-menu/typescript/ken-menu.steps.ts` (M, see note) | Yes |
| C9 | Mac ops tooling (e2e test runner, per D-M63zi-1 / D-M63zs-1 test-tooling role in `server/scripts/`) | `server/scripts/e2e-runner.ts` (M); `server/scripts/e2e-runner-job-question-text.test.ts` (A); `server/scripts/e2e-runner-package.test.ts` (untracked) | No |
| C4 | Server HTTP layer | none in this milestone (context only: target of the runner's request) | — |

Note on `server/check-menu/typescript/ken-menu.steps.ts`: attributed to C16 because it is the TypeScript half of the job check menu (its header: "the server's fixed check menu for TypeScript projects", FR163), and `server/src/jobs/checkMenu.ts` reads it by path (`join(import.meta.dir, "..", "..", "check-menu", "typescript", "ken-menu.steps.ts")`). Its location is outside C16's agreed `Location` (`server/src/jobs/`). The architecture does not name `check-menu/` anywhere.

Note on `server/scripts/e2e-runner-package.test.ts`: untracked in the working tree at observation time. Its header cites M63zx / FR144 / AC142. It is included in the change set per the record rule.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 | C4 | HTTP request from the e2e runner to the server's job-answers route | `server/scripts/e2e-runner.ts`, `answerJobQuestions`: `await call("POST", \`/v1/jobs/${id}/answers\`, { answers });` (diff hunk at line ~430) |

Edges not drawn: `server/src/jobs/checkMenu.ts` imports `./packageInstall`, `./scenarios` (both C16); `checkMenuBooleanAttr.test.ts` imports `./checkMenu` and `./createProject` (both C16); `e2e-runner-package.test.ts` and `e2e-runner-job-question-text.test.ts` import `./e2e-runner` (same component, C9). `e2e-runner.ts` imports only Node built-ins (`node:child_process`, `node:fs`, `node:path`) apart from the HTTP call above.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | A Markdown report under `reports/`. It is not code and matches no component's responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | A Markdown report under `reports/`. It is not code and matches no component's responsibility. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes directory. It is not code and matches no component's responsibility. Its contents were not opened. |

## Claim vs Observation

- Claimed `C16`: the diff contains C16 files (`server/src/jobs/checkMenu.ts`, two new `server/src/jobs/checkMenu*.test.ts` files). Matched.
- Observed `C9` (e2e test runner in `server/scripts/`): not in the claimed components. The architecture's D-M63zi-1 / D-M63zs-1 place such tooling under C9's role, but the milestone's Architecture field lists only C16.
- Observed `server/check-menu/typescript/ken-menu.steps.ts` at a path outside C16's agreed Location. Attributed to C16 above; the architecture does not mention `check-menu/`.
- Claimed components with no files in the diff: none.
