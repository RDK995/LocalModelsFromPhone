# M63zm run 1 check (T2)

Read-only checks. No HTTP request sent to either server. No file in the run folder or stdout folder was edited.

## a. Exit status and stdout result

```
$ cat .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.exit
1
[exit 0]

$ cat .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.txt
FAIL e2e-front-end-screen (feature db893b7a-e08c-409a-b19e-07957857baf1): job 291c76df-659d-4038-ba56-46f83f84a757 became stuck: Setup took longer than 30 minutes; the feature became paused: Job 1 (Scaffold Vite + React + Tailwind entry files) is stuck: Setup took longer than 30 minutes
[exit 0]
```

## b. Run folder contents (AC2)

```
$ ls -la .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro
total 9192
drwxr-xr-x  9 ryankenny  staff      288  6 Nov 15:22 .
drwxr-xr-x  6 ryankenny  staff      192  6 Nov 15:24 ..
-rw-r--r--  1 ryankenny  staff    37105  6 Nov 15:22 feature.json
-rw-r--r--  1 ryankenny  staff      176  6 Nov 15:22 git-log.txt
drwxr-xr-x  3 ryankenny  staff       96  6 Nov 15:22 jobs
-rw-r--r--  1 ryankenny  staff    12464  6 Nov 15:22 real-server.jsonl
-rw-r--r--  1 ryankenny  staff      984  6 Nov 15:22 report.md
-rw-r--r--  1 ryankenny  staff  4634896  6 Nov 15:22 requests.jsonl
-rw-r--r--  1 ryankenny  staff      350  6 Nov 15:22 runner.log
[exit 0]

$ ls -la .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/jobs
total 944
drwxr-xr-x  3 ryankenny  staff      96  6 Nov 15:22 .
drwxr-xr-x  9 ryankenny  staff     288  6 Nov 15:22 ..
-rw-r--r--  1 ryankenny  staff  482691  6 Nov 15:22 291c76df-659d-4038-ba56-46f83f84a757.json
[exit 0]
```

- report (report.md): PRESENT, .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/report.md
- feature record (feature.json): PRESENT, .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/feature.json
- job records (jobs/*.json): PRESENT, .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/jobs/291c76df-659d-4038-ba56-46f83f84a757.json
- request log (requests.jsonl): PRESENT, .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/requests.jsonl
- test project's git log (git-log.txt): PRESENT, .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/git-log.txt


## c. Owner's real server (AC4, pid and start time)

```
$ ps -o pid=,lstart= -p 54255
54255 Thu  5 Nov 22:13:12 2026    
[exit 0]

$ launchctl list | grep com.harness.server
54255	-15	com.harness.server
[exit 0]
```

Before values (from precheck-and-launch.md): pid 54255, started Thu 5 Nov 2026 22:13:12. Pid and start time match: UNCHANGED.

## d. HTTP methods in the real-server log and runner log (AC4)

```
$ python3 -c "import json,collections
c=collections.Counter(); n=0
for l in open('.harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/real-server.jsonl'):
    if l.strip():
        n+=1; c[json.loads(l).get('method')]+=1
print('real-server.jsonl lines:', n)
print('distinct method values:', dict(c))"

real-server.jsonl lines: 152
distinct method values: {'GET': 152}
[exit 0]

$ head -n1 .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/real-server.jsonl
{"method":"GET","path":"/v1/jobs","status":200,"at":"2026-11-06T14:44:04.677Z"}
[exit 0]

$ grep -nEi '\b(POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b' .harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/runner.log; echo "non-GET matches above: $?"
non-GET matches above: 1
[exit 0]
```

Verdict: GET-ONLY (every line in real-server.jsonl has method GET; runner.log has no non-GET method; grep exit 1 means no match).

## e. Runner processes

```
$ ps -p 44457,44459; echo "ps exit: $?"
  PID TTY           TIME CMD
ps exit: 1
[exit 0]
```

Neither runner pid (44457, 44459) is present: no runner still running.

## Round log check

```
$ grep -c '^## Run ' .harness/evidence/e2e/round-log.md
1
[exit 0]
```
