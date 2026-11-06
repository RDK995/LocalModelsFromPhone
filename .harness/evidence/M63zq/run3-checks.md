# M63zq Run 3 read-only checks (task M63zq-T2)

Run folder: .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/
Checks were run read-only. No HTTP request was sent, no server was started, stopped or restarted, and no runner was run.

## a. Run folder contents

Command: `ls -la .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/` and `ls -la .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/jobs/`

```
total 6272
drwxr-xr-x  9 ryankenny  staff      288  6 Nov 21:31 .
drwxr-xr-x  9 ryankenny  staff      288  6 Nov 21:33 ..
-rw-r--r--  1 ryankenny  staff    65128  6 Nov 21:31 feature.json
-rw-r--r--  1 ryankenny  staff      176  6 Nov 21:31 git-log.txt
drwxr-xr-x  3 ryankenny  staff       96  6 Nov 21:31 jobs
-rw-r--r--  1 ryankenny  staff     9676  6 Nov 21:31 real-server.jsonl
-rw-r--r--  1 ryankenny  staff     1174  6 Nov 21:31 report.md
-rw-r--r--  1 ryankenny  staff  3117384  6 Nov 21:31 requests.jsonl
-rw-r--r--  1 ryankenny  staff      445  6 Nov 21:31 runner.log

total 576
drwxr-xr-x  3 ryankenny  staff     96  6 Nov 21:31 .
drwxr-xr-x  9 ryankenny  staff    288  6 Nov 21:31 ..
-rw-r--r--  1 ryankenny  staff  294909  6 Nov 21:31 f80c1dc1-a1c9-4fc6-8721-048e2b0c7b83.json
```

Result: all seven required entries are present and non-empty. jobs/ holds one .json file.

## b. Non-GET requests in requests.jsonl

Command: python3 one-liner over `requests.jsonl` that lists each non-GET method, path and status, and counts 409 responses.

```
total lines 1373
non-GET count 7
('POST', '/v1/projects', 201)
('POST', '/v1/features', 201)
('POST', '/v1/features/79478229-2df7-46fa-8fbf-f828c3f8671d/answers', 200)
('POST', '/v1/features/79478229-2df7-46fa-8fbf-f828c3f8671d/enough', 200)
('POST', '/v1/features/79478229-2df7-46fa-8fbf-f828c3f8671d/plan/approve', 200)
('POST', '/v1/jobs/f80c1dc1-a1c9-4fc6-8721-048e2b0c7b83/approve', 200)
('POST', '/v1/jobs/f80c1dc1-a1c9-4fc6-8721-048e2b0c7b83/approve', 200)
409 count 0
```

Result: POST /v1/projects returned 201. The 409 count is 0.

## c. real-server.jsonl

Command: `wc -l`, `grep -c '"method":"GET"'`, and `grep -v '"method":"GET"'` over `real-server.jsonl`.

```
total lines: 118
GET lines: 118
non-GET lines (must be none):
(none)
```

Result: 118 lines, all GET. No non-GET line.

## d. Real server unchanged

Command: `ps -o pid=,lstart= -p 54255`

```
54255 Thu  5 Nov 22:13:12 2026    
```

Result: pid 54255, started Thu 5 Nov 22:13:12 2026. Matches the value recorded before the run.

## e. Test server status

Command: `cd server && bun run scripts/test-server.ts status`

```
running: pid 75590, port 7799, home /Users/ryankenny/.phone-models-test
exit 0
```

## f. Code change check between a61ef2ac and 4b517fd7

Command: `git diff --stat a61ef2ac 4b517fd7 -- . ':!.harness'`

```
(empty)
```

Result: no change outside .harness/ between a61ef2ac and 4b517fd7. The commit reported by the run's report.md therefore has the same non-.harness code as a61ef2ac.
