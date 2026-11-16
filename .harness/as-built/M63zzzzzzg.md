# As Built — M63zzzzzzg

Baseline: 048fd9192a340b2ee3b9ab390d3072e01ccbe5e9
Change source: git diff 048fd9192a340b2ee3b9ab390d3072e01ccbe5e9 HEAD (7 files, `.harness/` excluded), plus `git status --porcelain -uall` (uncommitted, `.harness/` excluded: 88 untracked files, no modified tracked files)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (unattended e2e loop driver, server/scripts)"]
```

No edge is drawn. Every changed file that carries code is attributed to C9, and no changed file imports, spawns, or requests anything in another architecture component (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | Tracked, changed: `server/scripts/e2e-driver-core.ts` (M), `server/scripts/e2e-driver-sessions.ts` (M), `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-round-log.ts` (M), `server/scripts/e2e-round-log.test.ts` (M), `server/scripts/e2e-driver-sessions.test.ts` (M), `server/scripts/e2e-driver-replay.test.ts` (A). Untracked: `server/scripts/e2e-runner-package.test.ts` (uncommitted). | Yes |

Attribution basis: `architecture.md` D-M63zs-1 places the unattended loop driver (`server/scripts/e2e-driver*.ts`) in the C9 role. The round log (`e2e-round-log.ts`) is the driver's own record and is attributed with it. `e2e-runner-package.test.ts` tests `e2e-runner.ts`, which is existing C9-role tooling.

No `NEW-` component was observed. The change set holds no responsibility outside C9 as the architecture describes it.

## Edges Observed

Cross-component edges: none.

Intra-C9 links, recorded for context only (not counted as edges):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| `e2e-driver.ts` | `e2e-round-log.ts` (changed) | `appendReplay` import | `server/scripts/e2e-driver.ts` line 64: `import { appendReplay, appendRun, ... } from "./e2e-round-log";` |
| `e2e-driver.ts` | `scripts/e2e-replay.ts` (existing C9 tooling, tracked at baseline, not in the change set) | Child process: `bun scripts/e2e-replay.ts --feature <f> --out-dir <dir>` (or `cfg.knownGoodReplayCmd`), 30-minute limit | `server/scripts/e2e-driver.ts`, replay step: `plain("replay", cfg.knownGoodReplayCmd ?? ["bun", "scripts/e2e-replay.ts"], ...)` |
| `e2e-driver.ts` | `replay.json` in the out-dir | File read of the child's output (pass / refused / not finished) | `server/scripts/e2e-driver.ts`: `readJson(join(outDir, "replay.json"))` |
| `e2e-driver-replay.test.ts` | `e2e-driver.ts`, `e2e-driver-core.ts` | Test imports of `createSteps`, `makeRoundLogSink`, `runLoop` | `server/scripts/e2e-driver-replay.test.ts` lines 5–6 |
| `e2e-driver-replay.test.ts` | `e2e-driver.ts` | Test imports; the test runs the replay step against a fake replay command | `server/scripts/e2e-driver-replay.test.ts` (fake command written as a shell script) |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file, name does not match any agreed component's responsibility, not in the commit range. |
| `reports/M51 series audit.md` (untracked) | Report document, not part of the system's code. |
| `reports/Model roles and upgrade options.md` (untracked) | Report document, not part of the system's code. |
| `reports/linkedin-graphic-src/` (untracked, 8 files under `reports/`, including `linkedin-self-fixing-loop.gif`, `.mp4`, `.png`) | Marketing or report graphics, not part of the system's code. |
| `research_notes/Model roles and upgrade options/` (untracked, 4 files) | Research notes, not part of the system's code. |
| `server/fixtures/plan-replies/replies/*.json` (untracked, 46 files) | Recorded model replies written by earlier loop runs. These are run data, not a component's code, and are not in the commit range. The changed `e2e-driver.ts` refers to this folder through the existing collector, but the files themselves are not committed here. |
| `server/fixtures/red-tests/tests/*.json` (untracked, 26 files) | Recorded red-test outputs written by earlier loop runs. Same reason as above. |

Totals: 95 changed files in the change set (7 tracked, 88 untracked). Attributed: 8 (7 tracked plus `e2e-runner-package.test.ts`). Unmapped: 87.

## Claim vs Observation

- C9 was claimed, and the change set contains C9-role files. The architecture's C9 `Location` line names `ops/`. Every attributed file is under `server/scripts/`. D-M63zs-1 in `architecture.md` assigns the driver to that folder in the C9 role, so this is a location difference against the Location line, not a different component.
- C9's `Responsibility` and `Realises` lines (token creation, LaunchAgent install, Tailscale Serve mapping, pf anchor, `ops/` installers, C13 and C14 installation, FR13, FR14, FR15, FR17, FR20, FR25) have no file in this change set. The C9 files here are the unattended loop driver, its round log and its replay step.
