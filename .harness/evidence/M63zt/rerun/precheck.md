# M63zt re-run pre-check (read-only)

Task: M63zt-T3. Taken before the loop driver's second real start. Nothing was started, stopped, restarted, signalled or committed. The only GET requests were to the real server (127.0.0.1:7789), and the token was never printed or written.

Times are UTC from `date -u +%Y-%m-%dT%H:%M:%SZ`:
- Checks 1, 2 (pgrep), 3 and 4a were run at 2026-11-07T13:44:06Z.
- The remaining commands (2b to 2e, 4b, 4c, 5, 6) ran in a second batch straight after, at about 13:44 to 13:45Z. That batch was not separately timestamped.

Branch at check time: m63zt-driver-rerun.

## 1. No runner running

Command: `pgrep -fl e2e-runner`
Exit: 1
Output: (none)
Result: no runner process.

## 2. No driver running

Command: `pgrep -fl e2e-driver`
Exit: 0
Output (trimmed to the relevant lines):
- `30717 /bin/zsh -c source /Users/ryankenny/.claude/shell-snapshots/... eval 'cd .../server && sed -n 475,483p scripts/e2e-driver.ts; ...'`
- `30721 30717 /bin/zsh -c ... (same text)`
Note: these are two zsh wrapper shells (parent pid 1488, elapsed 42:23). Their command lines only contain the text "e2e-driver", because they run earlier tool commands. They are not the driver. The driver's own process would be `bun ... e2e-driver.ts run`, and none exists. The real driver check is the status command and the pid file below.

Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts status`
Exit: 0
Output: `not running (last outcome: failed-twice: build did not finish twice in a row: build session exited with status 1)`

Command: `ls -la .harness/evidence/e2e/driver/`
Exit: 0
Output (trimmed): `driver.pid` is NOT in the list. The entries are alert-test-send.md, commands.log (12:15), current-step.json (12:15), driver.log (12:15), outcome.json (12:15) and steps/ (12:15).

Command: `test -e .harness/evidence/e2e/driver/driver.pid`
Result: absent.

## 3. Test server status

Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status`
Exit: 0
Output: `running: pid 75590, port 7799, home /Users/ryankenny/.phone-models-test`
Note: left running and untouched, as the packet requires.

## 4. Real server (com.harness.server, 127.0.0.1:7789)

Command: `lsof -nP -iTCP:7789 -sTCP:LISTEN`
Exit: 0
Output (trimmed): `bun 54255 ryankenny 4u IPv4 ... TCP 127.0.0.1:7789 (LISTEN)`
PID: 54255

Command: `ps -o pid=,lstart=,command= -p 54255`
Exit: 0
Output: `54255 Thu  5 Nov 22:13:12 2026     /opt/homebrew/bin/bun src/index.ts`
Start time: Thu 5 Nov 2026 22:13:12 (local time, per ps lstart).

Read-only GETs (token read inline from ~/.phone-models/token; response bodies not kept, only the status and state counts):
- `curl --max-time 10 -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/jobs` → HTTP 200. Count 65 by state: ready_for_sign_off 57, waiting_for_you 2, approved 2, stuck 3, thrown_away 1. Nothing is running or clarifying.
- `curl --max-time 10 -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/features` → HTTP 200. Count 4 by state: running 1, stopped 2, waiting_for_plan_approval 1.

Note: the runner's busy check (realServerBusy in server/scripts/e2e-runner.ts) treats a job that is running or clarifying, and a feature that is asking or planning, as busy. None of the jobs match. The feature in state "running" is not one of the busy states, so the busy check would read the server as idle. This is recorded as an observation only. It is not a block.

## 5. Git

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current`
Exit: 0
Output: `m63zt-driver-rerun`

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD main origin/main`
Exit: 0
Output:
- HEAD: 8c3d899a5938dbe7bc9696caadcf38978658671e
- main: 04bb92b7be06984856c1dd1c34b52e2533f656e3
- origin/main: 5f1657d579205643a4da01c76e97eff7531edb8c

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 for-each-ref refs/remotes --format='%(refname) %(objectname)'`
Exit: 0
Output:
- refs/remotes/origin/HEAD 5f1657d579205643a4da01c76e97eff7531edb8c
- refs/remotes/origin/m24-live-wwii-proof d602c6d926806bb425c7da19b2166b6ba8096999
- refs/remotes/origin/main 5f1657d579205643a4da01c76e97eff7531edb8c
- refs/remotes/origin/research/fast-local-deep-research-redesign b0702a0f1e3385bea836a0e37a057b025962ab31

No fetch, pull or push was run.

## 6. Claude CLI

Command: `~/.local/bin/claude --version`
Exit: 0
Output: `2.1.319 (Claude Code)`
No session was started and no prompt was sent.

## Summary

- No runner process.
- Driver: not running per its status command. No driver.pid exists. The two pgrep hits are tool wrapper shells, not a driver.
- Test server: running, pid 75590, port 7799. Left alone.
- Real server: pid 54255, started Thu 5 Nov 2026 22:13:12 local, command `bun src/index.ts`. Both GETs returned HTTP 200.
- Branch: m63zt-driver-rerun (not main or master).
- Claude CLI: 2.1.319.

Pre-check: OK to start
