# M63zt re-run: driver start (T4)

Branch/HEAD at start: m63zt-driver-rerun / ee1c9fc74884988d97c58c35fbd48e56243439be. Times UTC.

## 0. Pre-start (13:46-13:47Z)
- `pgrep -fl 'e2e-driver.ts run'` exit 1, empty. `pgrep -fl 'e2e-runner.ts'` exit 1, empty.
- `status` before: `not running (last outcome: failed-twice: ...)`. No driver.pid.
- precheck.md last line `Pre-check: OK to start`.

## 1. Start
Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts start --round 2 --start-at build --milestone M63zr --feature e2e-front-end-screen`
Time 13:47:01Z to 13:47:05Z. Exit 0. Output: `driver started: pid 40471`. Started once only. The sign-in check (e2e-check-session, pid 40456, see commands.log) ran first and let it start.

## 2. Status (13:47:07Z)
`bun run scripts/e2e-driver.ts status` -> `running: pid 40471, current step: build (milestone M63zr) since 2026-11-07T13:47:05.245Z`

## 3. Driver process (13:47:07Z)
`ps -o pid=,ppid=,lstart=,command= -p 40471` -> `40471 1 Sat 7 Nov 13:47:05 2026 /opt/homebrew/Cellar/bun/1.4.0/bin/bun run scripts/e2e-driver.ts run --round 2 --start-at build --milestone M63zr --feature e2e-front-end-screen`
Parent is 1 (launchd), so it outlived the starting shell.
`pgrep -fl caffeinate` -> `40474 caffeinate -i -s -w 40471` (also an unrelated `40248 caffeinate -i -t 300`).

## 4. current-step.json and driver.log
current-step.json: `{"step":"build","milestone":"M63zr","startedAt":"2026-11-07T13:47:05.245Z","driverPid":40471}`
driver.log tail (new lines after the older 12:15 history): `2026-11-07T13:47:05.223Z caffeinate pid 40474`

## 5. commands.log (tail)
```
13:47:01.670Z 40456 check  claude -p <prompt: 44 chars> --max-turns 1 --name e2e-check-session
13:47:05.199Z 40471 driver bun run scripts/e2e-driver.ts run --round 2 --start-at build --milestone M63zr --feature e2e-front-end-screen
13:47:05.223Z 40474 caffeinate caffeinate -i -s -w 40471
13:47:05.225Z 40475 git    git rev-parse --abbrev-ref HEAD
13:47:05.246Z 40476 build  /Users/ryankenny/.local/bin/claude -p <prompt: 2270 chars> --name e2e-build-M63zr
```
Build session pid 40476. `ps -o pid=,lstart=,command= -p 40476` (13:47:15Z) -> `40476 Sat 7 Nov 13:47:05 2026 /Users/ryankenny/.local/bin/claude -p /harness:implement M63zr ...` alive.
The previous attempt's outcome.json now shows as deleted in git status (driver removed it on start); other old files were overwritten. Not touched by me.

## 6. Second look
Foreground `sleep` was refused by the harness hook, so I spent the time on other reads. The second look was taken at 13:47:53Z, 48 s after the start (not the full 2 minutes).
`status` -> `running: pid 40471, current step: build (milestone M63zr) since 2026-11-07T13:47:05.245Z`. `ps -p 40476` -> `40476 Sat 7 Nov 13:47:05 2026` still alive. driver.log has no new line about the session. Last previous attempt failed within 2 s with 'Not logged in'; this session has now lived 48 s, which suggests the sign-in fix works. Nothing intervened.

## 7. Post-check (13:47:15Z)
- Real server: `lsof -nP -iTCP:7789 -sTCP:LISTEN` pid 54255; `ps -o pid=,lstart= -p 54255` -> `54255 Thu 5 Nov 22:13:12 2026`. Identical to precheck.md.
- `git rev-parse main origin/main` -> 04bb92b7be06984856c1dd1c34b52e2533f656e3 / 5f1657d579205643a4da01c76e97eff7531edb8c. Identical.
- `git for-each-ref refs/remotes`: four refs, all identical to precheck.md (origin/main 5f1657d5..., m24-live-wwii-proof d602c6d9..., research/fast-local... b0702a0f...).
- `grep -c -i push commands.log` -> 0. `grep -c 7789 commands.log` -> 0.
- Branch/HEAD seen: m63zt-driver-rerun / ee1c9fc74884988d97c58c35fbd48e56243439be.

Start: driver running pid 40471, first step build M63zr started 2026-11-07T13:47:05Z, session pid 40476
