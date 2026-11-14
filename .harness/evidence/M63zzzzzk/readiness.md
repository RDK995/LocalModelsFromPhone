# M63zzzzzk-T1 readiness check (read-only)

Check time (UTC): 2026-11-14T11:38:25Z (`date -u +%Y-%m-%dT%H:%M:%SZ`)

Nothing was started, stopped, restarted, moved, fetched, pushed or committed. No HTTP request was made to 127.0.0.1:7789.

## 1. Prerequisites DONE

Command: `python3 -c "import json;m=json.load(open('.harness/state.json'))['milestones'];[print(k,m[k]['status']) for k in ['M63zzzzy','M63zzzzz','M63zzzzza','M63zzzzzb','M63zzzzzc','M63zzzzzd','M63zzzzze','M63zzzzzf','M63zzzzzg','M63zzzzzh','M63zzzzzi']]"` → exit 0

```
M63zzzzy DONE
M63zzzzz DONE
M63zzzzza DONE
M63zzzzzb DONE
M63zzzzzc DONE
M63zzzzzd DONE
M63zzzzze DONE
M63zzzzzf DONE
M63zzzzzg DONE
M63zzzzzh DONE
M63zzzzzi DONE
```

Result: all 11 prerequisites DONE.

## 2. No runner or driver running

Command: `pgrep -fl e2e-runner` → exit 1, no output (nothing running)

Command: `pgrep -fl e2e-driver` → exit 1, no output (nothing running)

Command: `cd server && bun run scripts/e2e-driver.ts status` → exit 0

```
not running (last outcome: stop-requested: stop requested)
```

Command: `ls -la .harness/evidence/e2e/driver/` → exit 0 (relevant lines)

```
-rw-r--r--  alert-test-send.md
-rw-r--r--  commands.log
-rw-r--r--  current-step.json
-rw-r--r--  driver.log
-rw-r--r--  outcome.json
drwxr-xr-x  steps
-rw-r--r--  stop-request   (contains 2026-11-12T20:39:44Z)
```

`driver.pid` is NOT present.

Result: runner and driver not running. The last driver outcome is a stop requested on 2026-11-12, and a `stop-request` file is still present.

## 3. Test server vs current commit

Command: `cd server && bun run scripts/test-server.ts status` → exit 0

```
running: pid 64031, port 7799, home /Users/ryankenny/.phone-models-test
```

Command: `ps -o pid=,lstart=,command= -p 64031` → exit 0

```
64031 Thu 12 Nov 20:02:04 2026     /opt/homebrew/Cellar/bun/1.4.0/bin/bun src/index.ts
```

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 log -1 --format='%H %cI'` → exit 0

```
232ef1a906dac09d3f5db9436d985179bef48aa5 2026-11-14T11:25:27Z
```

Comparison: the test server started 12 Nov 2026 (20:02 local time). HEAD's commit time is 14 Nov 2026 11:25:27Z. The server start is earlier than the commit time, and the gap is more than a day, so timezone offset does not matter.

Result: current commit: NO (restart needed, the driver's way). The run task must restart the test server first.

## 4. Owner's real server on 127.0.0.1:7789

Command: `lsof -nP -iTCP:7789 -sTCP:LISTEN` → exit 0

```
COMMAND   PID      USER   FD   TYPE             DEVICE SIZE/OFF NODE NAME
bun     54255 ryankenny    4u  IPv4 0x777411f5a2b8e581      0t0  TCP 127.0.0.1:7789 (LISTEN)
```

Command: `ps -o pid=,lstart=,command= -p 54255` → exit 0

```
54255 Thu  5 Nov 22:13:12 2026     /opt/homebrew/bin/bun src/index.ts
```

Result: real server listening on 127.0.0.1:7789 with pid 54255, started 5 Nov 2026 22:13:12 local time.

## 5. Git

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current` → exit 0

```
m63zzzzzk-front-end-screen-live-run
```

Command: `git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD main` → exit 0

```
232ef1a906dac09d3f5db9436d985179bef48aa5   (HEAD)
04bb92b7be06984856c1dd1c34b52e2533f656e3   (main)
```

Result: on the expected branch. HEAD is not the same as main (HEAD is ahead of main on this branch). This is informational only.

## 6. Feature exists

Command: `grep -n '"e2e-front-end-screen"' .harness/e2e/test-features.json` → exit 0

```
4:      "name": "e2e-front-end-screen",
```

The driver's featuresPath default is `.harness/e2e/test-features.json` (server/scripts/e2e-driver.ts line 701).

Result: feature present.

## Readiness

Items 1, 2, 4 and 6 hold. Item 3 is NO, which is allowed: the run task restarts the test server before the run.

Readiness: OK to run
