# As Built — M63zzzzzza

Baseline: e168c1f2997c341935cd2f460cddee7f3a25cbeb
Change source: git diff e168c1f2997c341935cd2f460cddee7f3a25cbeb HEAD (branch m63zzzzzza-screen-kit-lay-on; committed range, `.harness/` excluded)

Claimed Components (milestone ### Architecture field): C16, C4

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  EXT["external: bun and git CLIs (not a component)"]
  C4 -->|"needsScreen(feature.description, feature.plan.jobs) — boolean (featureRoutes.ts)"| C16
  C4 -->|"layScreenKit({projectFolder, branch, install}) — set / present / failed (featureRoutes.ts)"| C16
  C4 -->|"JobsOptions.screenKitInstall test seam passed as install (jobRoutes.ts, featureRoutes.ts)"| C16
  C4 -->|"feature record: stopped_reason, events, screen_kit_* events (featureRoutes.ts, featureStore.ts)"| C16
  C16 -->|"Bun.spawn(['bun','install']) and git() calls (screenKitLay.ts)"| EXT
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer (`server/src/http/`) | M `server/src/http/featureRoutes.ts`; M `server/src/http/jobRoutes.ts`; A `server/src/http/featureScreenKit.test.ts`; A `server/src/http/featureScreenKitTsconfig.test.ts` | Yes (Architecture field) |
| C16 | Jobs and projects (`server/src/jobs/`, defined by Deviations D-M36-1 and D-M53-1, not under `## Components`) | A `server/src/jobs/screenKit.ts` (fixed screen rule `needsScreen`); A `server/src/jobs/screenKit.test.ts`; A `server/src/jobs/screenKitLay.ts` (`layScreenKit`: kit copy, package.json/tsconfig merge, install, one commit); A `server/src/jobs/screenKitLay.test.ts`; A `server/src/jobs/screenKitLayTsconfig.test.ts`; M `server/src/jobs/featureStore.ts` (Feature record gains `stopped_reason`, `events`); M `server/fixtures/greeting-kits/README.md`; A `server/fixtures/greeting-kits/typescript-screen/` (`bunfig.toml`, `package.json`, `src/App.tsx`, `test/happydom.ts`, `tsconfig.json`) | Yes (Architecture field) |

Attribution note: the screen kit's rule and lay-on are attributed to C16 because they are a starter-kit style set-up on a project plus a feature-lifecycle step, which D-M36-1 and D-M53-1 already give to C16. No `NEW-` component was drawn. The greeting-kit fixture is attributed to C16 as the test kit that `kitsDir()` resolves to (kit files and README; not a component of their own).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (`featureRoutes.ts`) | C16 (`screenKit.ts`) | Feature description and approved job list in; boolean out | `import { needsScreen } from "../jobs/screenKit";` and `needsScreen(feature.description, feature.plan.jobs)` inside `buildFeatureRoutes` (featureRoutes.ts diff, hunk `@@ -218,6 +246,11 @@`) |
| C4 (`featureRoutes.ts`) | C16 (`screenKitLay.ts`) | Project folder and feature branch in; `set` / `present` / `failed` result out | `import { layScreenKit } from "../jobs/screenKitLay";`; `layKitOrStop` calls `layScreenKit({ projectFolder: folder, branch, install: options.screenKitInstall })` (featureRoutes.ts diff, hunk `@@ -200,6 +202,31 @@`) |
| C4 (`jobRoutes.ts`) | C16 (`screenKitLay.ts`, via `JobsOptions`) | Optional installer function, test seam | `screenKitInstall?: (dir: string) => Promise<...>;` added to `export interface JobsOptions` (jobRoutes.ts diff, hunk `@@ -48,6 +48,8 @@`); read at featureRoutes.ts `install: options.screenKitInstall` |
| C4 (`featureRoutes.ts`) | C16 (`featureStore.ts`) | Feature record update with `state: "stopped"`, `stopped_reason`, `waiting_for_mac: false` and `screen_kit_set` / `screen_kit_present` / `screen_kit_file_kept` / `screen_kit_failed` events | featureRoutes.ts diff `add([... kind: "screen_kit_set" ...])` and `add([... kind: "screen_kit_failed" ...], { state: "stopped", stopped_reason: ... })`; featureStore.ts +4 lines (`stopped_reason`, `events` fields) |
| C16 (`screenKitLay.ts`) | external `bun` CLI | `bun install` in the project worktree (600 s timeout) | `Bun.spawn(["bun", "install"], { cwd: dir, ... })` in `defaultInstall` |
| C16 (`screenKitLay.ts`) | external `git` CLI | Worktree, commit and ancestry commands on the project repo | `import { git } from "./taskGuards";` and `git(...)` calls; `git` is `export async function git(cwd, args)` at `server/src/jobs/taskGuards.ts:40` |

Intra-component reference, not drawn: `screenKitLay.ts` imports `kitsDir` from `./createProject` (`server/src/jobs/createProject.ts:20`), both C16.

No edge to C7 (Ollama) or any model call: `screenKit.ts` has no imports and no model call; `screenKitLay.ts` imports only `fs`, `os`, `path`, `./createProject`, `./taskGuards`.

## Unmapped Files

Committed change set: all 16 files in `git diff e168c1f2 HEAD` outside `.harness/` were attributed (16 of 16).

Uncommitted, untracked paths shown by `git status --porcelain` outside `.harness/` (81 entries). The caller states these are pre-existing and not this milestone's; they are listed here and not attributed. Only the two code paths were stat-checked, not read.

| File | Why it could not be attributed |
| --- | --- |
| `server/fixtures/plan-replies/replies/*.json` (46 untracked paths) | Untracked, outside the committed range; caller states pre-existing, not this milestone. Fixture data, not a component. |
| `server/fixtures/red-tests/tests/*.json` (26 untracked paths) | Untracked, outside the committed range; caller states pre-existing, not this milestone. Fixture data, not a component. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (6 paths) | Untracked report and media output; not code; outside the committed range; caller states pre-existing. |
| `research_notes/Model roles and upgrade options/` (1 path) | Untracked notes folder; not code; outside the committed range; caller states pre-existing. |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, mtime 2026-11-10; file name does not match any agreed or observed responsibility; outside the committed range; caller states pre-existing. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, mtime 2026-11-07; outside the committed range; caller states pre-existing. No milestone file references it (grep of the 16 changed files for `orkerTurn` or `e2e-runner-package` returned nothing). |

## Claim vs Observation

No mismatch.

- Both claimed components (C16, C4) are present in the committed change set, and no committed component is unclaimed.
- Document note, not a component mismatch: C16 has no entry under `## Components` in `.harness/architecture.md`; its definition is in the Deviations section (D-M36-1, D-M53-1). The milestone's Architecture field names it.
