# As Built — M63zzg

Baseline: 41cc9e14f6be29c4d4ebcba66c4d1d863ff50eae
Change source: git diff 41cc9e14f6be29c4d4ebcba66c4d1d863ff50eae HEAD (committed work; `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (server/scripts e2e tooling, per D-M63zs-1)"]
  C9 -->|"e2e-driver.ts imports writeRunTable; refreshRunTable() after run and diagnose steps"| C9
```

Note: both ends of the only observed edge are C9. No cross-component edge is drawn: the run table reads files from the evidence folder and writes `run-table.md`, which are filesystem operations, not a component boundary. No new component was observed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | server/scripts/e2e-run-table.ts (new, 199 insertions); server/scripts/e2e-run-table.test.ts (new, 164); server/scripts/e2e-driver.ts (modified, +32, 0 deletions); server/scripts/e2e-driver.test.ts (modified, +43, 0 deletions) | Yes (M63zzg `### Architecture` field: C9) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-driver.ts) | C9 (e2e-run-table.ts) | Function call `writeRunTable(evidenceDir, roundLogPath, runTablePath)`; intra-component, not a boundary crossing | server/scripts/e2e-driver.ts:56 `import { writeRunTable } from "./e2e-run-table";` and the `refreshRunTable()` helper that calls it, wrapped around `steps.run` and `steps.diagnose` |

Cross-component edges observed in this milestone: 0.

Not drawn: no HTTP, spawn, or import from `server/src/` (C4, C6 etc.), `ops/`, or `mobile/` appears in the four changed files.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/scripts/e2e-runner-package.test.ts | Untracked (not in the committed diff). Excluded by the caller as outside this milestone; not opened. |
| reports/M51 series audit.md | Untracked, not in the committed diff. File name names a different subject (M51 series audit) from M63zzg; not opened, not attributed. |
| reports/Model roles and upgrade options.md | Untracked, not in the committed diff. File name names a different subject; not opened, not attributed. |
| research_notes/Model roles and upgrade options/ | Untracked directory, not in the committed diff. File name names a different subject; not opened, not attributed. |

## Claim vs Observation

- Claimed C9 with Location `ops/`. The observed C9 files are all under `server/scripts/`. The C9 role for `server/scripts/` tooling is recorded in architecture.md D-M63zs-1 (which names the driver files, not `e2e-run-table.ts`). The run table files are not named in that deviation record.
- No other claimed component is absent from the diff: the M63zzg Architecture field lists only C9, and the diff contains C9 files.
- No observed component was unclaimed: the only observed component is C9.
