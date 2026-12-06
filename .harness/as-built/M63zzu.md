# As Built — M63zzu

Baseline: ebb18d3b5d8eaa1d512eec4afb33e626aea5d615
Change source: git diff ebb18d3b5d8eaa1d512eec4afb33e626aea5d615 HEAD (branch m63zzu-browser-checks, HEAD b2eb64ba)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  EXT["npm registry (external, not in Components)"]
  C16 -->|"bun add --dev --exact happy-dom@20.12.0 @happy-dom/global-registrator@20.12.0 (interactionDepsArgv via runInstall, jobs.ts)"| EXT
  C16 -.->|"test only: createServer import (jobsInteractionDeps.test.ts)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (defined by D-M36-1; not listed under `## Components`, which holds C1–C15 only) | server/src/jobs/checkMenu.ts (M), server/src/jobs/jobs.ts (M), server/src/jobs/interactionDeps.ts (A), server/src/jobs/interactionDeps.test.ts (A), server/src/jobs/checkMenuInteraction.test.ts (A), server/src/jobs/checkMenuSelectorBlank.test.ts (A), server/src/http/jobsInteractionDeps.test.ts (A, test of C16 through C4), server/check-menu/typescript/ken-menu.steps.ts (M, menu step definitions copied into each job's working copy; the location is outside server/src/jobs/) | Yes (Architecture field: C16) |
| EXT-npm | npm registry (external) | none in the change set; reached by the `bun add` command built in interactionDeps.ts | No (not in Components; C15 covers public web only) |

No `NEW-<name>` component was identified. The check-menu step file, the interaction-dependency helper and the menu entries all fall within C16's job-and-check responsibility as written in D-M36-1 and its later records.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | EXT-npm | A `bun add --dev --exact happy-dom@20.12.0 @happy-dom/global-registrator@20.12.0` install run in the job's working copy, when a menu job's approved checks use an open, type or click step and the project does not list both packages | server/src/jobs/interactionDeps.ts `interactionDepsArgv()`; server/src/jobs/jobs.ts (new block after `check_menu_written`, `this.limits.installRunner ?? runInstall(worktree, interactionDepsArgv(), ...)`) |
| C16 (test) | C4 (context) | Test-only import of the HTTP server factory to drive job routes; not a runtime edge | server/src/http/jobsInteractionDeps.test.ts line 10: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn: the import edges from jobs.ts to checkMenu.ts, interactionDeps.ts and the other C16 modules are internal to C16. The step file's runtime imports of `@cucumber/cucumber` and the project's own react and happy-dom run inside the job's project folder, not against another component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/package.json (M) | Server-wide dependency manifest; the architecture assigns no component to dependency manifests. The diff adds devDependencies `happy-dom` 20.12.0 and `@happy-dom/global-registrator` 20.12.0, the same pins interactionDeps.ts uses. |
| server/bun.lock (M) | Lockfile for the same server package manifest; adds resolved entries for happy-dom, @happy-dom/global-registrator, ws, entities, whatwg-mimetype, buffer-image-size and @types packages. Not a component's responsibility. |
| server/scripts/e2e-runner-package.test.ts | Untracked (git status `??`), not in the commit range; the caller states it is unrelated to M63zzu. Header refers to M63zx / FR144, not inspected further. |
| reports/M51 series audit.md | Untracked (git status `??`), not in the commit range, outside the server; not inspected. |
| reports/Model roles and upgrade options.md | Untracked (git status `??`), not in the commit range, outside the server; not inspected. |
| research_notes/Model roles and upgrade options/ | Untracked (git status `??`), not in the commit range, outside the server; not inspected. |

Files excluded as the harness's own record: everything under `.harness/` (including the modified `.harness/evidence/e2e/*` entries shown by git status).

Attribution count: 8 of 14 files in the change set attributed (10 committed in the range, 4 uncommitted and listed by git status outside the range). The 8 attributed files are all committed.

## Claim vs Observation

- Claimed `C16`: observed. The committed diff contains C16 files (server/src/jobs/*, server/check-menu/typescript/ken-menu.steps.ts) and C16's job path in jobs.ts.
- C16 is not in the architecture's `## Components` section (only C1–C15 are listed there). It appears only through decision D-M36-1 and later decision records.
- Location of C16's check-menu step file: `server/check-menu/typescript/ken-menu.steps.ts` is outside C16's recorded location `server/src/jobs/`. Attributed by responsibility (FR163 menu step definitions copied into jobs).
- Edge to the npm registry (C16 → external `bun add` of happy-dom and @happy-dom/global-registrator at pinned versions): observed in code; no edge for this exists in the architecture's Interfaces for C16.
- Dependency manifest and lockfile changes (server/package.json, server/bun.lock): present in the diff; not attributed to any component and not described in the architecture.
- The e2e runner test and the reports/research notes are uncommitted and outside this milestone's commit range; they were recorded only as listed above.
