# As Built — M63zs

Baseline: 6ae38778412eca57077d708977a80c8ca1fcdf53
Change source: git diff 6ae38778412eca57077d708977a80c8ca1fcdf53 HEAD (branch m63zs-loop-driver, 28 commits after baseline), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (loop driver, alerts, practice run)"]
  NEWRL["NEW-e2e-round-log (unplanned)"]
  CTXRUN["e2e-runner.ts and test-server.ts (pre-existing, context)"]
  CTXSRV["C4 real server 127.0.0.1:7789 (context)"]
  EXTCLAUDE["claude CLI (external)"]
  EXTGIT["git CLI (external)"]
  EXTCAFF["caffeinate (external)"]
  EXTNTFY["ntfy server, HTTPS (external, not in architecture)"]

  C9 -->|"appendRun, appendStepNote, endRoundLog, setLaterFields"| NEWRL
  C9 -->|"imports newRunId; spawns default runner and test-server commands"| CTXRUN
  C9 -->|"passes --real-url to the runner (read-only busy check)"| CTXSRV
  C9 -->|"spawns headless claude -p per judgement step"| EXTCLAUDE
  C9 -->|"runChild('git', ...)"| EXTGIT
  C9 -->|"spawns caffeinate -i -s -w <pid>"| EXTCAFF
  C9 -->|"HTTPS POST of alert text to ntfy_server/ntfy_topic"| EXTNTFY
```

Internal C9 wiring (not drawn, same component): `e2e-driver.ts` imports `e2e-driver-core.ts` (runLoop), `e2e-driver-sessions.ts` (session commands), `e2e-alert.ts` (sendAlert) and `e2e-round-log.ts`; `e2e-driver-practice.ts` starts and stops the driver through `sh -c` (`Bun.spawn`, lines 176 and 198).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (loop driver, ntfy alert sender, practice run; by D-M63zs-1 the C9 role) | `server/scripts/e2e-driver.ts`, `server/scripts/e2e-driver-core.ts`, `server/scripts/e2e-driver-sessions.ts`, `server/scripts/e2e-driver-practice.ts`, `server/scripts/e2e-alert.ts`, `server/scripts/e2e-driver.test.ts`, `server/scripts/e2e-driver-core.test.ts`, `server/scripts/e2e-driver-sessions.test.ts`, `server/scripts/e2e-driver-practice.test.ts`, `server/scripts/e2e-alert.test.ts`, `server/scripts/fixtures/claude-help-2.1.319.txt`, `server/scripts/fixtures/e2e-driver-practice/claude`, `server/scripts/fixtures/e2e-driver-practice/runner`, `server/scripts/fixtures/e2e-driver-practice/test-server` (14 files) | Yes (Architecture field C9; the driver and alert are named in D-M63zs-1, architecture.md line 746) |
| NEW-e2e-round-log | Round-log helper for the fix loop: adds an entry-line append used for step notes and the "Loop ended" line (`appendEntryLine`) | `server/scripts/e2e-round-log.ts` (modified, +38 lines, 0 deleted) | No |

Context only (not changed in this milestone, referenced by the code above): `server/scripts/e2e-runner.ts`, `server/scripts/test-server.ts`, the real server on 127.0.0.1:7789 (C4), external `claude`, `git`, `caffeinate`, ntfy server.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-driver.ts) | NEW-e2e-round-log | Round-log writes (create, append run, step notes, later fields, end) | `server/scripts/e2e-driver.ts:46` `import { appendRun, appendStepNote, createRoundLog, endRoundLog, setLaterFields } from "./e2e-round-log"` |
| C9 (e2e-driver.ts) | e2e-runner.ts (context) | `newRunId` import; runner command run as a child process | `server/scripts/e2e-driver.ts:47` import; `server/scripts/e2e-driver.ts:427` default `bun run scripts/e2e-runner.ts` |
| C9 (e2e-driver.ts) | test-server.ts (context) | Test-server command run as a child process (`plain("test-server", cfg.testServerCmd, ...)`) | `server/scripts/e2e-driver.ts:214`; default at `server/scripts/e2e-driver.ts:428` `bun run scripts/test-server.ts` |
| C9 (e2e-driver.ts) | C4 real server (context) | `--real-url` argument passed to the runner for its read-only busy check; the GET itself is made by the runner, which is outside this change set and was not read | `server/scripts/e2e-driver.ts:289` `args.push("--real-url", cfg.realUrl, ...)`; default `DEFAULT_REAL_URL = "http://127.0.0.1:7789"` at `server/scripts/e2e-driver.ts:52` |
| C9 (e2e-driver-sessions.ts) | claude CLI (external) | Headless `claude -p` session per judgement step, `--permission-mode bypassPermissions`, spawned by the driver | `server/scripts/e2e-driver-sessions.ts:246` `"-p"`, `:251` `"bypassPermissions"`, `:265` returns `cmd` (default `~/.local/bin/claude`); spawned at `server/scripts/e2e-driver.ts:179` `spawn(cmd, args, ...)` |
| C9 (e2e-driver.ts) | git CLI (external) | Git commands in the repo root (branch checks, etc.) | `server/scripts/e2e-driver.ts:213` `runChild("git", "git", args, { cwd: cfg.repoRoot, ... })` |
| C9 (e2e-driver.ts) | caffeinate (external) | Keep-awake process bound to the driver pid | `server/scripts/e2e-driver.ts:482` `spawn("caffeinate", ["-i", "-s", "-w", String(process.pid)], ...)` |
| C9 (e2e-alert.ts) | ntfy server (external) | HTTPS POST of the alert text to `<ntfy_server>/<ntfy_topic>`; server and topic read at send time from `~/.config/harness-e2e/alert.json` (file not read for this record) | `server/scripts/e2e-alert.ts:68` `fetchImpl(url, { method: "POST", body: text, ... })`; config path `server/scripts/e2e-alert.ts:23` |

Edges Observed: 8 rows (1 to NEW-e2e-round-log, 3 to context nodes, 4 to external nodes). The diagram draws the runner and test-server rows as one arrow, so it shows 7 arrows. Internal C9 wiring is not counted.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`), outside `.harness/`, not committed on this branch. Content is an audit of the M51 series, unrelated to the loop driver. Not attributed to any component. |
| `reports/Model roles and upgrade options.md` | Untracked, outside `.harness/`, not committed on this branch. Content is a model-roles research note, unrelated to the loop driver. Not attributed. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked, outside `.harness/`, not committed. Research note on model tier routing, not an agreed component. Not attributed. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked, outside `.harness/`, not committed. Research note on job model candidates. Not attributed. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked, outside `.harness/`, not committed. Research note on review chat models. Not attributed. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked, outside `.harness/`, not committed. Research note on runtime reliability. Not attributed. |

Also present in `git status --porcelain` and excluded as `.harness/` (the harness's own record): `.harness/milestones.md` (modified), `.harness/state.json` (modified), `.harness/evidence/M63zs-review-cycle3.log` (untracked).

## Claim vs Observation

- `Claimed Components` lists only C9. The diff contains C9 files (driver, alert, practice run, tests, fixtures). C9 is observed and claimed.
- NEW-e2e-round-log is observed (`server/scripts/e2e-round-log.ts`, +38 lines) and is not claimed. Neither the Components section nor D-M63zs-1 names the round-log helper.
- The C9 Responsibility text in `## Components` (architecture.md lines 141-149) does not mention the loop driver, headless sessions, the ntfy alert sender or the practice run. Those responsibilities appear in the code under C9 and are recorded only in D-M63zs-1 (architecture.md line 746).
- The C9 Location in `## Components` is `ops/` (architecture.md line 147). No file under `ops/` is in the change set. All C9 files are under `server/scripts/`, as D-M63zs-1 states.
- The architecture's I12–I14 interface list for C9 names launchctl, token file, Tailscale and pf. The change set has no edge of those kinds; the new edges are the ones listed in Edges Observed.
