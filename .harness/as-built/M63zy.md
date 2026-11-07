# As Built — M63zy

Baseline: c2bad2612aa4f215cbb6d25d2b620b2346b4e2b7
Change source: git diff c2bad2612aa4f215cbb6d25d2b620b2346b4e2b7 HEAD (branch m63zy-harness-plugin-loaded, excluding `.harness/`), plus `git status --porcelain` for uncommitted work

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (e2e driver files in server/scripts)"]
  CLAUDE["claude CLI (external, headless sessions)"]
  PLUG["Harness plugin folder /Users/ryankenny/Tools/AgenticCodingHarness (external, filesystem)"]
  RUN["e2e-runner.ts (pre-existing, context, not in change set)"]
  ALERT["e2e-alert.ts (pre-existing, context, not in change set)"]
  LOG["e2e-round-log.ts (pre-existing, context, not in change set)"]
  C9 -->|"spawn claude with --plugin-dir <folder>"| CLAUDE
  C9 -->|"existsSync skills/implement/SKILL.md"| PLUG
  C9 -->|"import newRunId"| RUN
  C9 -->|"import sendAlert"| ALERT
  C9 -->|"import appendRun, appendStepNote, etc."| LOG
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | server/scripts/e2e-driver.ts, server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver.test.ts, server/scripts/e2e-driver-core.test.ts, server/scripts/e2e-driver-sessions.test.ts | Yes (Architecture field: C9). Path differs from C9's Location `ops/`; the driver is placed in C9's role by agreed deviation D-M63zs-1 (architecture.md, Deviations). |

No file in the change set was attributed to a `NEW-` component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 | claude CLI (external) | Headless session command carrying `--plugin-dir <folder>` (default `/Users/ryankenny/Tools/AgenticCodingHarness`) | server/scripts/e2e-driver-sessions.ts:244-245 (DEFAULT_PLUGIN_DIR), :273-274 (`"--plugin-dir"` in sessionCommand args); server/scripts/e2e-driver.ts:446 (`spawn(cmd.cmd, cmd.args, ...)`); server/scripts/e2e-driver.ts:529 (`pluginDir: values.get("--plugin-dir") ?? DEFAULT_PLUGIN_DIR`) |
| C9 | Harness plugin folder (filesystem) | Read-only existence check of `<folder>/skills/implement/SKILL.md` at start (via signInCheck) and before each build/review step | server/scripts/e2e-driver-sessions.ts:248 (`harnessSkillFile`); server/scripts/e2e-driver.ts:436 (`if (!existsSync(harnessSkillFile(pluginDir))) return harnessMissing`); server/scripts/e2e-driver.ts:288-290 (per-step check, `kind: "harness-missing"`) |
| C9 | e2e-runner.ts (pre-existing, context) | Import of `newRunId` (not changed in this milestone) | server/scripts/e2e-driver.ts:56 (`import { newRunId } from "./e2e-runner";`) |
| C9 | e2e-alert.ts (pre-existing, context) | Import of `sendAlert`; the alert path that sends to ntfy lives in that file, which is not in the change set | server/scripts/e2e-driver.ts:42 (`import { sendAlert } from "./e2e-alert";`) |
| C9 | e2e-round-log.ts (pre-existing, context) | Import of round-log append/create functions (not changed in this milestone) | server/scripts/e2e-driver.ts:55 (`import { appendRun, ... } from "./e2e-round-log";`) |

Not drawn: no edge from the diff to the real server (127.0.0.1:7789) or to the test server; no edge to a `C4`–`C8` component; no new network call. Edges between the three driver files are inside C9 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/scripts/e2e-runner-package.test.ts (untracked, `git status`) | Uncommitted. Its header comment cites M63zx / FR144 / AC142 and imports `./e2e-runner`. The M63zy milestone's Evidence section describes this file as the stopped driver's untracked M63zx leftover, not M63zy output. Not attributed to C9 or to any milestone-owned component; no M63zy edge drawn from it. |
| reports/M51 series audit.md (untracked, `git status`) | Untracked research/audit document; no code; no link to the driver responsibility. Not attributable to any component. |
| reports/Model roles and upgrade options.md (untracked, `git status`) | Untracked research document; no code; not attributable to any component. |
| research_notes/Model roles and upgrade options/ (untracked directory, `git status`) | Untracked research-notes directory; no code; not attributable to any component. Contents not enumerated. |

## Claim vs Observation

- Claimed C9, observed C9 (six tracked driver files, 247 insertions / 18 deletions across server/scripts). Match at component level.
- The agreed Location for C9 is `ops/`; every changed C9 file is under `server/scripts/`. Recorded agreed placement: D-M63zs-1 in architecture.md (Deviations) puts the driver in the C9 role at `server/scripts`.
- The milestone's Outcome names `.harness/e2e/routine.md` (start-options paragraph) as changed. That path is under `.harness/`, so it is outside the change set by rule; it was not inspected.
- The milestone's Outcome names the new tests as beside the three driver test files; the three test files are in the diff (see Components Observed).
- Untracked `server/scripts/e2e-runner-package.test.ts` appears in `git status` and is not part of the M63zy commits (see Unmapped Files).
