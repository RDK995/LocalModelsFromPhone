# As Built — M63zzzzzg

Baseline: e06a092bb3dc0e9530efe1d92969363b5285ddf9
Change source: git diff e06a092bb3dc0e9530efe1d92969363b5285ddf9 HEAD (branch m63zzzzzg-stand-in-answers, HEAD 9880ade8), plus uncommitted files shown by git status --porcelain outside .harness/

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (e2e test tooling role, server/scripts)"]
  C4T["C4 — Server HTTP layer, test copy on 127.0.0.1:7799 (context, unchanged)"]
  C4R["C4 — Server HTTP layer, real server on 127.0.0.1:7789 (context, unchanged)"]
  CLI["claude CLI, headless (external, not a component)"]
  C9 -->|"POST /v1/jobs/{id}/task-question {choice} (stand-in answer, FR225)"| C4T
  C9 -->|"Bun.spawn of claude -p, one turn, stand-in prompt (FR225)"| CLI
  C9 -->|"GET /v1/jobs, /v1/features, /v1/jobs/{id} only (pre-existing, context)"| C4R
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (e2e test-tooling role) | `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-driver-sessions.ts` (M), `server/scripts/e2e-runner-stand-in.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (untracked, see note) | Yes (claimed as C9) |

Attribution basis for C9: the architecture's C9 Location is `ops/`, but the decision records `D-M63zi-1` and `D-M63zs-1` place Mac-side test tooling under `server/scripts/` in the C9 role. The files above are that tooling. No file under `ops/` was touched.

Note on `server/scripts/e2e-runner-package.test.ts`: it is untracked in the working tree, not in the milestone's commits. Its header cites M63zx / FR144 / AC142, so it belongs to an earlier milestone's work, but it is included here because `git status --porcelain` shows it outside `.harness/`.

No `NEW-*` component was observed. The stand-in responsibility (FR225) is implemented inside the C9 test-tooling files and is attributed there.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (e2e-runner.ts) | C4 test copy (127.0.0.1:7799) | POST `/v1/jobs/${id}/task-question` with `{ choice }`, sent once per helped answer | `server/scripts/e2e-runner.ts` `answerTaskQuestion`: `await call("POST", \`/v1/jobs/${id}/task-question\`, { choice: reply.choice })`; `call` posts to `base` = `opts.baseUrl`, set by `baseUrl = http://127.0.0.1:${opts.port}` (line 685), default port `DEFAULT_TEST_PORT = 7799` (test-server.ts line 26). Note: the literal route string appears in `server/src/http/*.test.ts` files; the server-side handler was not located by literal string in non-test source during this record. |
| C9 (e2e-runner.ts) | claude CLI (external) | `Bun.spawn([command.cmd, ...command.args])` running `claude -p <stand-in prompt> --output-format json`, one turn, time limited to 5 min; reply read from stdout | `server/scripts/e2e-runner.ts` `defaultStandIn` (line ~117); command built by `standInCommand` in `server/scripts/e2e-driver-sessions.ts` (`cmd` defaults to `~/.local/bin/claude`) |
| C9 (e2e-runner.ts) | C4 real server (127.0.0.1:7789) | GET only, for context; pre-existing code, not changed by this milestone | `server/scripts/e2e-runner.ts` line ~314: `fetch(\`${real.baseUrl...}${path}\`, { method: "GET", ... })` |

Internal imports, not edges: `e2e-runner.ts` imports `./e2e-driver-sessions` (`parseStandInReply`, `standInCommand`) and `./test-server` (start/stop); `e2e-driver-sessions.ts` imports only `node:os` and `node:path`. The test file imports `./e2e-runner`. All are within C9.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, and the name matches no agreed component responsibility. It sits in the server's jobs folder, but it has no content to attribute. |

## Claim vs Observation

- Claimed C9 is observed (test-tooling role in `server/scripts/`). Identity matches; the location differs from the architecture's C9 Location `ops/`, which the decision records D-M63zi-1 and D-M63zs-1 already account for.
- C9's `ops/` responsibilities (token creation, LaunchAgent install, Tailscale Serve mapping, pf anchor, PWA retirement, C13/C14 install) have no file in this milestone's change set. The C9 observed here is the test-tooling role only.
- The C9 Realises list in the architecture does not include FR225. The diff's new code is FR225 (stand-in answers for task questions).
- `server/scripts/e2e-runner-package.test.ts` is uncommitted in the working tree and cites M63zx, not this milestone (see Components Observed note).
- `server/src/jobs/orkerTurn.ts` is an untracked empty file outside any commit (see Unmapped Files).
- Diff stat for the commits: 4 files, +392 / -2 (`e2e-runner-stand-in.test.ts` added, 157 lines; `e2e-runner.ts` 97 changed; `e2e-driver-sessions.ts` 90 added).
