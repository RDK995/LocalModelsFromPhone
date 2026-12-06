# M63zt precheck: state before the driver's first real start

All checks are read-only. Nothing was started, stopped, restarted, committed, fetched or pushed.
Check block taken at: 2026-11-07T12:13:46Z (`date -u +%Y-%m-%dT%H:%M:%SZ`, run before check 1).
Checks 4 to 6 ran within the same minute.

## 1. No runner running

Command: `pgrep -fl e2e-runner`
Exit status: 1
Output: (none)
Result: nothing running.

## 2. No driver running

Command: `pgrep -fl e2e-driver`
Exit status: 1
Output: (none)

Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts status`
Exit status: 0
Output: `not running`
Note: the status printed no last outcome. `outcome.json` is not in the driver folder, so no earlier run has recorded one.

Command: `ls -la .harness/evidence/e2e/driver/`
Exit status: 0
Output (trimmed):
```
driver.log    -- not present
driver.pid    -- not present
commands.log  -- not present
current-step.json -- not present
outcome.json  -- not present
alert-test-send.md  (3344 bytes, 7 Nov 11:18)
```
Check: `driver.pid` exists → no.

## 3. Test server status

Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status`
Exit status: 0
Output: `running: pid 75590, port 7799, home /Users/ryankenny/.phone-models-test`
Result: running (pid 75590). Not touched.

## 4. Real server (com.harness.server, 127.0.0.1:7789)

Command: `lsof -nP -iTCP:7789 -sTCP:LISTEN`
Exit status: 0
Output (trimmed):
```
COMMAND   PID      USER   FD   TYPE  NODE NAME
bun     54255 ryankenny    4u  IPv4  0t0  TCP 127.0.0.1:7789 (LISTEN)
```

Command: `ps -o pid=,lstart=,command= -p 54255`
Exit status: 0
Output: `54255 Thu  5 Nov 22:13:12 2026     /opt/homebrew/bin/bun src/index.ts`

Command: `curl -s -o <tmpfile> -w '%{http_code}' -H "Authorization: Bearer $(cat ~/.phone-models/token)" http://127.0.0.1:7789/v1/jobs`
(One GET, the job list used by the runner's busy check in `server/scripts/e2e-runner.ts`, `checkRealServer`. The token was not written anywhere. The response body was not kept.)
HTTP status: 200
Job count by state (65 jobs total):
- approved: 2
- ready_for_sign_off: 57
- stuck: 3
- thrown_away: 1
- waiting_for_you: 2

No job is `running` or `clarifying`, so the job half of the busy check finds nothing busy. The feature list (`GET /v1/features`) was not read, so the feature half of the busy check is not recorded here.

## 5. Git

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current`
Exit status: 0
Output: `m63zt-driver-start`

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD main origin/main`
Exit status: 0
Output:
```
b580741554cb8438e29d9d6b99af91694b26db53
04bb92b7be06984856c1dd1c34b52e2533f656e3
5f1657d579205643a4da01c76e97eff7531edb8c
```

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 for-each-ref refs/remotes --format='%(refname) %(objectname)'`
Exit status: 0
Output:
```
refs/remotes/origin/HEAD 5f1657d579205643a4da01c76e97eff7531edb8c
refs/remotes/origin/m24-live-wwii-proof d602c6d926806bb425c7da19b2166b6ba8096999
refs/remotes/origin/main 5f1657d579205643a4da01c76e97eff7531edb8c
refs/remotes/origin/research/fast-local-deep-research-redesign b0702a0f1e3385bea836a0e37a057b025962ab31
```

Note: local `main` (04bb92b7) and `origin/main` (5f1657d5) differ. This is recorded only for comparison after the start.

## 6. Claude CLI

Command: `~/.local/bin/claude --version`
Exit status: 0
Output: `2.1.319 (Claude Code)`
No session was started and no prompt was sent.

## Summary of state

- Runner: not running.
- Driver: not running, no pid file, no outcome recorded.
- Test server: running, pid 75590, port 7799.
- Real server: pid 54255, started Thu 5 Nov 2026 22:13:12, HTTP 200 on the job list, no job running or clarifying.
- Branch: m63zt-driver-start (not main or master).

Pre-check: OK to start
