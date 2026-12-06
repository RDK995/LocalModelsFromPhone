# M63zzt-T1 precheck
Sun Nov  8 19:56:16 UTC 2026
## 1 driver status
not running (last outcome: round-limit: round limit 5 reached)
## ps
## 2 real server before
COMMAND   PID      USER   FD   TYPE             DEVICE SIZE/OFF NODE NAME
bun     54255 ryankenny    4u  IPv4 0x777411f5a2b8e581      0t0  TCP 127.0.0.1:7789 (LISTEN)
  PID STARTED                      COMMAND
54255 Thu Nov  5 22:13:12 2026     /opt/homebrew/bin/bun src/index.ts
## 3 phone-models before
total 24
drwx------    9 ryankenny  staff   288 Oct 29 17:22 .
drwxr-x---+  51 ryankenny  staff  1632 Nov  8 19:55 ..
drwx------    6 ryankenny  staff   192 Nov  6 07:39 features
-rw-r--r--    1 ryankenny  staff    86 Oct 17 05:19 job-model.json
drwx------  156 ryankenny  staff  4992 Nov  6 08:27 jobs
-rw-------    1 ryankenny  staff  2197 Oct 29 17:22 projects.json
drwx------    5 ryankenny  staff   160 Sep 29 15:12 retired-pwa
-rw-------    1 ryankenny  staff    64 Sep 25 08:44 token
drwx------   61 ryankenny  staff  1952 Nov  6 08:21 worktrees
b50da8b11320f66f5267b5463c12b158e42f58034fd6584b435ea739daa512ca  /Users/ryankenny/.phone-models/job-model.json
356e717a17122c02c75a7da6c83f6e46d8fdda19aeaa9bdae77277f2f977e02a  /Users/ryankenny/.phone-models/projects.json
## 4
{"model": "qwen3.6:35b-a3b", "num_ctx": 32768, "review_model": "qwen3.8:27b"}
## 5
m63zzt-restart-loop-trial-model
a3acf596861e747137f9e6e962a5218b3562a973
M63zzq 4274413e
0
M63zzr ff38b21e
0
M63zzs ebb18d3b
0
M63zzu cc7860c1
0
M63zzv 5f1d3120
0
M63zzn a3acf596
0
## 6 test status before
running: pid 38147, port 7799, home /Users/ryankenny/.phone-models-test

Notes: ps filter for e2e-driver/e2e-runner/runner matched nothing. Separately, pid 93005 (bun run .../build-menu.ts, milestone-build script) and pid 3232 (claude -p /harness:implement M63zzt, this session) are running; neither is the e2e driver or runner.
No dedicated health path exists in server/src; GET /health returns 401 (unauthenticated, server answers) on both ports. Status code only recorded.
Real server 7789: pid 54255, start Thu Nov 5 22:13:12 2026, before and after identical. ~/.phone-models listing and sha256s identical before and after.
(First restart attempt failed harmlessly: 'timeout' command not found on macOS; nothing ran.)

## 6 restart (retry, no timeout binary on macOS; script has own 15s/8s waits)
Sun Nov  8 19:56:28 UTC 2026
restarted: pid 3933, port 7799
exit 
running: pid 3933, port 7799, home /Users/ryankenny/.phone-models-test
  PID STARTED                      COMMAND
 3933 Sun Nov  8 19:56:28 2026     /opt/homebrew/Cellar/bun/1.4.0/bin/bun src/index.ts
GET 7799 /health:
401
## after: real server
COMMAND   PID      USER   FD   TYPE             DEVICE SIZE/OFF NODE NAME
bun     54255 ryankenny    4u  IPv4 0x777411f5a2b8e581      0t0  TCP 127.0.0.1:7789 (LISTEN)
  PID STARTED                      COMMAND
54255 Thu Nov  5 22:13:12 2026     /opt/homebrew/bin/bun src/index.ts
GET 7789 /health:
401
## phone-models after
total 24
drwx------    9 ryankenny  staff   288 Oct 29 17:22 .
drwxr-x---+  51 ryankenny  staff  1632 Nov  8 19:55 ..
drwx------    6 ryankenny  staff   192 Nov  6 07:39 features
-rw-r--r--    1 ryankenny  staff    86 Oct 17 05:19 job-model.json
drwx------  156 ryankenny  staff  4992 Nov  6 08:27 jobs
-rw-------    1 ryankenny  staff  2197 Oct 29 17:22 projects.json
drwx------    5 ryankenny  staff   160 Sep 29 15:12 retired-pwa
-rw-------    1 ryankenny  staff    64 Sep 25 08:44 token
drwx------   61 ryankenny  staff  1952 Nov  6 08:21 worktrees
b50da8b11320f66f5267b5463c12b158e42f58034fd6584b435ea739daa512ca  /Users/ryankenny/.phone-models/job-model.json
356e717a17122c02c75a7da6c83f6e46d8fdda19aeaa9bdae77277f2f977e02a  /Users/ryankenny/.phone-models/projects.json

## Verification command
    test -s .harness/evidence/M63zzt/precheck.md && curl -s -o /dev/null -w "%{http_code}
" -m 5 http://127.0.0.1:7799/health   # 401 = server answering, no token sent
