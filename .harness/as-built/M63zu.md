# As Built — M63zu

Baseline: 8a2a3b11eddc0a72753afd1b7f14f4e177c8c09a
Change source: git diff 8a2a3b11eddc0a72753afd1b7f14f4e177c8c09a HEAD (branch m63zu-driver-sign-in; HEAD = dc340d7e)

Scope note: `.harness/` excluded throughout. `git status --porcelain` also shows three untracked owner entries outside `.harness/` (`reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`). They are not committed, are not part of the milestone's commits, and the milestone's Baseline note says they are left alone. They are listed under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (e2e driver, server/scripts)"]
  EXTC["EXT-claude-cli (external, not in architecture)"]
  EXTN["EXT-ntfy (external, not in architecture)"]
  C9 -->|"sign-in check (new) and step sessions spawn `claude`; session env adds USER"| EXTC
  C9 -->|"owner alerts: signed-out, out-of-usage, start refused (via e2e-alert.ts)"| EXTN
```

Intra-component calls (e2e-driver.ts -> e2e-driver-sessions.ts / e2e-driver-core.ts) are not drawn, since both ends are C9.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-driver-core.ts` (M), `server/scripts/e2e-driver-sessions.ts` (M), `server/scripts/e2e-driver.test.ts` (M), `server/scripts/e2e-driver-core.test.ts` (M), `server/scripts/e2e-driver-sessions.test.ts` (M), `server/scripts/fixtures/e2e-driver-practice/claude` (M, +6 lines) | Yes (milestone Architecture field: C9). Location match only via Deviation D-M63zs-1 (see Claim vs Observation) |

External parties (not components, no C-id): the `claude` CLI binary (spawned by the driver) and the ntfy alert channel (reached through `e2e-alert.ts`, which is not in this change set).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-driver.ts`, `signInCheck`) | EXT-claude-cli | Spawn of a headless `claude` session for the sign-in check, built by `sessionCommand("check", ...)` | `server/scripts/e2e-driver.ts` diff: `signInCheck(...)` calls `sessionCommand("check", ...)` and `spawn(cmd.cmd, cmd.args, { cwd: cmd.cwd, env: cmd.env, ... })` (new in this milestone) |
| C9 (`e2e-driver.ts`, step runner `spawn`) | EXT-claude-cli | Spawn of a headless `claude` session per step; env now includes `USER` | `server/scripts/e2e-driver.ts:406` (HEAD) `child = spawn(cmd.cmd, cmd.args, { cwd: cmd.cwd, env: cmd.env, ... })`; env built in `server/scripts/e2e-driver-sessions.ts:271-277` (HEAD) with `env.USER ??= userInfo().username`; `SESSION_SIGN_IN_ENV = ["USER"]` at `e2e-driver-sessions.ts:61` |
| C9 (`e2e-driver.ts`, `start` path and `runLoop` deps) | EXT-ntfy | Owner alert text (signed-out, out-of-usage, start refused) handed to `sendAlert` | `server/scripts/e2e-driver.ts:39` (HEAD) `import { sendAlert } from "./e2e-alert";`; new call sites in the diff: `sendAlert(check.message, ...)` in the start path; `e2e-driver-core.ts` `deps.alert(text)` at line 289 wired to `sendOwner` (HEAD `e2e-driver.ts:585`). Transport (HTTPS POST to ntfy) is recorded in architecture Deviation D-M63zs-1; `e2e-alert.ts` itself is not in this change set and was not opened |

Not drawn:
- C9 -> C4 (127.0.0.1:7789, owner's real server): no request issued by the changed code. The only reference is `--real-url` passed to the runner as an argument (`server/scripts/e2e-driver.ts:301`, HEAD, unchanged by this milestone). Driver code has no fetch to 7789.
- C9 -> `server/scripts/e2e-runner.ts` and C9 -> `server/scripts/test-server.ts` (spawned via `runnerCmd` / `testServerCmd`, `e2e-driver.ts:489-490` HEAD): pre-existing and not added or changed by this milestone's diff; not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked owner file outside `.harness/` and outside any agreed component's responsibility; not committed; milestone Baseline note says it is left alone |
| `reports/Model roles and upgrade options.md` | Untracked owner file outside `.harness/` and outside any agreed component's responsibility; not committed; milestone Baseline note says it is left alone |
| `research_notes/Model roles and upgrade options/` | Untracked owner directory (contents not enumerated); outside `.harness/` and outside any agreed component's responsibility; not committed; milestone Baseline note says it is left alone |

## Claim vs Observation

- Claimed components: C9 only. Observed in the diff: C9 (all 7 committed files). No `NEW-` component observed: every committed file is driver code or its tests or its test fixture, which fall under C9's responsibility as recorded in Deviation D-M63zs-1.
- Location mismatch: C9's `Location` line in `architecture.md` names `ops/`. No file under `ops/` changed in this milestone. All 7 changed files are under `server/scripts/`, which C9 covers only through Deviation D-M63zs-1 (`.harness/architecture.md`, the `D-M63zs-1` entry, which places the driver in `server/scripts` in the C9 role).
- No other mismatch. The milestone's Architecture field lists only C9, and no edge to C4, C5, C6, C7, C12, C13 or C14 is observed in this change set.
