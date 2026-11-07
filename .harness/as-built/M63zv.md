# As Built — M63zv

Baseline: 91dbb1593971def838e365d9c0b8d6b73502bd85
Change source: git diff 91dbb1593971def838e365d9c0b8d6b73502bd85 HEAD (branch m63zv-problem-fix-updates, HEAD f492c2b8), excluding `.harness/`. `git status --porcelain` (excluding `.harness/`) showed 3 untracked owner entries, listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (driver, round log, alert call; files under server/scripts/)"]
  EXTNTFY["EXT-ntfy (external, not in architecture; context)"]
  EXTCLAUDE["EXT-claude CLI sessions (external, not in architecture; context)"]
  C9 -->|"problem/fix update text via sendAlert, HTTPS POST to ntfy"| EXTNTFY
  EXTCLAUDE -->|"diagnosis.json and fix-plan.json phone_update, read by the driver"| C9
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-driver.ts` (M, +25/-3), `server/scripts/e2e-driver-core.ts` (M, +42), `server/scripts/e2e-driver-sessions.ts` (M, +2/-2), `server/scripts/e2e-driver-practice.ts` (M, +91/-), `server/scripts/e2e-round-log.ts` (M, +5), `server/scripts/fixtures/e2e-driver-practice/claude` (M, +17/-), tests: `server/scripts/e2e-driver.test.ts`, `e2e-driver-core.test.ts`, `e2e-driver-sessions.test.ts`, `e2e-driver-practice.test.ts`, `e2e-round-log.test.ts` (all M) | Yes (milestone Architecture field: C9). Location match only via Deviation D-M63zs-1 (`.harness/architecture.md` line 746: FR141 driver is Mac-side test tooling in `server/scripts/`, C9 role) |

No `NEW-` component observed. Every changed file is driver code, round-log code, its tests, or its fake-claude fixture, all of which fall under the driver role recorded in D-M63zs-1. No file in the change set is under `ops/` (0 of 11).

Diff totals: 11 files, 399 insertions, 19 deletions.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-driver.ts`, `sendUpdate` in `run()`) | EXT-ntfy (external) | Problem and fix update text, sent through the existing alert channel | New call `const r = await sendAlert(text, alertTo ? { toFile: alertTo } : {});` inside `sendUpdate` (diff, `server/scripts/e2e-driver.ts`). `sendAlert` is imported from `./e2e-alert` (HEAD line 40, unchanged). Transport: `ntfyTransport` in `server/scripts/e2e-alert.ts` line 61 (file not in this change set; transport recorded in D-M63zs-1). |
| EXT-claude CLI sessions (external) | C9 (`e2e-driver.ts`, `updateOf` reads) | The sessions write `phone_update` into `diagnosis.json` and `fix-plan.json`; the driver reads them | Prompt text added in `server/scripts/e2e-driver-sessions.ts` (diagnose step item 2 and plan-fix step 6). Driver reads via `updateOf(j)` in `createSteps` (diff, `server/scripts/e2e-driver.ts`). Sessions are spawned with `claudeBin` (`e2e-driver-sessions.ts` line 278, HEAD). |

Intra-component (not drawn): `e2e-driver-core.ts` `sendUpdate` calls `roundLog.note` → `makeRoundLogSink` → `appendUpdateNote` in `e2e-round-log.ts` (all C9).

No edge observed in this change set to C4, C5, C6, C7, C8, C10, C12, C13 or C14. The change set contains no request to `127.0.0.1:7789` or any other server URL.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Owner's untracked report. Not in any agreed component's responsibility and not committed to the milestone branch. Left alone. |
| `reports/Model roles and upgrade options.md` (untracked) | Owner's untracked report. Same reason. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Owner's untracked research notes. Contents not opened. Same reason. |

Files Attributed: 11 of 14 (11 committed, 3 untracked entries).

## Claim vs Observation

- Claimed components: C9. Observed components: C9. The claimed component is present in the diff, and no unclaimed component was observed.
- C9 Location names `ops/`. The change set touches 0 files under `ops/`; all 11 committed files are under `server/scripts/` (and `server/scripts/fixtures/`). Matched via D-M63zs-1, as recorded in M63zu.md.
- C9 Depends on C4, C8, C10, C13, C14. No edge to any of these appears in this change set (see Edges Observed).
- The milestone's Outcome names the "alert sender" as part of the subsystem. `server/scripts/e2e-alert.ts` is not in the change set; the update path calls `sendAlert` unchanged.
