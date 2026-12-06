# M63zo-T2 Run 2 checks (read-only; no HTTP requests; nothing started, stopped or restarted)

## Run folder contents
Run folder: .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/
- report.md: present
- feature.json: absent (expected: no feature was made)
- jobs/: present, empty (0 entries; expected)
- requests.jsonl: present
- git-log.txt: present
- runner.log: present
- real-server.jsonl: present (2 lines)
- diagnosis.md: present

## Real server unchanged
- `launchctl list | grep com.harness.server`: `54255	-15	com.harness.server`
- `ps -o lstart= -p 54255`: `Thu  5 Nov 22:13:12 2026`
- Matches the expected pid 54255 and start time from .harness/evidence/M63zo/precheck-and-launch.md.

## Requests to the real server
- real-server.jsonl: 2 lines; methods observed: {GET}. All lines are GET.
- runner.log: one non-GET token match. Line 2 reads "the run failed: POST /v1/projects was refused with 409 ...". That POST was the runner's request to the test server (port 7799) and was refused. It is a message about a request, not a request to the real server (7789). The real-server.jsonl log has only GET entries.
