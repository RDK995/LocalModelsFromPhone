# As Built — M63zzzzzzy

Baseline: 62cfc53ee4be1b606f7dffc8c4edbd0866d2f7b8
Change source: git diff 62cfc53ee4be1b606f7dffc8c4edbd0866d2f7b8 HEAD (committed range, HEAD = c3398ddc), plus git status --porcelain (uncommitted, outside .harness/)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing, not changed)"]
  C16 -->|"test imports createServer and drives the job route"| C4
```

Notes on the diagram: the external npm package `happy-dom` (imported by `server/src/jobs/cssSelector.ts`) is a library, not a component, so it is not drawn. Imports between files inside C16 are not component boundaries and are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M), `server/src/jobs/cssSelector.ts` (A), `server/src/jobs/lockedFailure.ts` (M), `server/src/jobs/checkMenuCssSelector.test.ts` (A), `server/src/jobs/checkMenuCssSelectorSyntax.test.ts` (A), `server/src/http/jobsImpossibleSelector.test.ts` (A) | Yes (milestone Architecture field: C16) |
| C4 (context only) | Server HTTP layer | none changed; `server/src/http/server.ts` is imported and called by one test file | No (not in the Architecture field; context only) |

Attribution basis for C16: `architecture.md` defines C16 only in deviation D-M36-1 (location `server/src/jobs/`, "jobs and projects", owns the job lifecycle and the checks run on proposals). The check-menu rule (`checkMenu.ts`, `cssSelector.ts`), the locked-failure classifier (`lockedFailure.ts`) and their tests sit in that location and in that responsibility. `server/src/http/jobsImpossibleSelector.test.ts` lives under C4's path, but its responsibility is the C16 job route and `impossibleCheckOf`; it is attributed to C16 and the C4 link is recorded as an edge.

Possible new-component question (not decided here): `cssSelector.ts` holds a single shared selector rule used by both `checkMenu.ts` and `lockedFailure.ts`. It is attributed to C16 because it sits inside C16's check code; no separate `NEW-` id is proposed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsImpossibleSelector.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only: the test imports `createServer` and calls it to drive the job HTTP route | `server/src/http/jobsImpossibleSelector.test.ts` line 10 `import { createServer, setValidToken, type OllamaStateClient } from "./server";` and line 48 `const server = createServer({` |

Intra-C16 links (not component boundaries, listed for completeness):
- `server/src/jobs/checkMenu.ts` → `server/src/jobs/cssSelector.ts`: line 11 `import { nonCssSelectorReason } from "./cssSelector";`, call at line 625 `return nonCssSelectorReason(value);`
- `server/src/jobs/lockedFailure.ts` → `server/src/jobs/cssSelector.ts`: line 13 `import { isCssSelector } from "./cssSelector";`, call at line 43 `return selector !== undefined && !isCssSelector(selector);`
- `server/src/jobs/checkMenuCssSelector.test.ts` → `checkMenu.ts`, `cssSelector.ts`, `planReplay.ts` (lines 3–5)
- `server/src/jobs/checkMenuCssSelectorSyntax.test.ts` → `checkMenu.ts`, `cssSelector.ts` (lines 3–4)

Library link (not a component, not drawn):
- `server/src/jobs/cssSelector.ts` → `happy-dom` package: line 3 `import { Window } from "happy-dom";`. The `checkMenuCssSelectorSyntax.test.ts` file also imports `happy-dom` (line 2).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Not in the milestone's commit range and not inspected for this record; not tied to M63zzzzzzy. |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Not in the milestone's commit range and not inspected for this record; not tied to M63zzzzzzy. |
| `server/fixtures/plan-replies/replies/*` and `server/fixtures/red-tests/tests/*` (untracked, dated 2026-11-11 to 2026-11-20 except the milestone's own fixture set) | Untracked loop-run captures. The fixture set this milestone needed (run 2026-11-20T22-50-04-409Z-1ba3r7) was committed at baseline 62cfc53e; none of these untracked files is part of this milestone's change. |
| `reports/`, `research_notes/` (untracked) | Outside the server code; no connection to this milestone's change set. |

Total untracked paths outside `.harness/` in `git status --porcelain`: 132. All are listed under the groups above. Uncommitted tracked changes outside `.harness/`: none.

Change-set count: 6 committed files attributed to C16, plus 132 untracked paths unmapped = 138 files in the change set.

## Claim vs Observation

- Claimed Components (milestone Architecture field): C16. Observed: C16 (6 committed files). Match.
- No file in the committed change set is attributed to a component other than C16 or to a new `NEW-` component.
- C4 is crossed by one test file; it is not claimed by this milestone. Recorded as context, not as an observed built component.
- Note on the record, not a claim mismatch: `architecture.md` has no `### C16` heading under `## Components` (components there run C1 to C15). C16's definition exists only in deviation D-M36-1 (line 668).
- The milestone's Architecture field lists C16 only; no other component id appears in its Architecture field.
