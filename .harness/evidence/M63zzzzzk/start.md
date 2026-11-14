# M63zzzzzk-T2 start record

UTC: restart 2026-11-14T11:39-11:40Z; runner started 2026-11-14T11:40:13Z.
Code commit: 8164a21b803f6e441c6f507c98b264ec4b97022f
Run id: 2026-11-14T11-40-13-812Z-cmlfh9

## Restart (from server/)
- `bun run scripts/test-server.ts stop` -> exit 0: stopped (pid 64031)
- `... status` -> exit 0: not running: port 7799, home /Users/ryankenny/.phone-models-test
- `... move-aside --project e2e-front-end-screen` -> exit 0: moved: /Users/ryankenny/.phone-models-test/moved-aside/2026-11-14T11-40-01-464Z-e2e-front-end-screen (entry, folder, 1 features, 4 jobs, 0 worktrees)
  (an earlier loop-quoted attempt of this step printed a usage error, exit 1, changed nothing; rerun directly)
- `... start` -> exit 0: started: pid 72170, port 7799
- `... status` -> exit 0: running: pid 72170, port 7799, home /Users/ryankenny/.phone-models-test
- `ps -o pid=,lstart=,command= -p 72170` -> 72170 Sat 14 Nov 11:40:01 2026 /opt/homebrew/Cellar/bun/1.4.0/bin/bun src/index.ts

## Runner (detached, one start; the first start attempt was blocked by a hook before running, no runner existed)
cd server && nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features "/Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json" --name e2e-front-end-screen --out-dir "/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-14T11-40-13-812Z-cmlfh9" > ".../M63zzzzzk/runner-stdout.log" 2>&1; echo $? > ".../M63zzzzzk/runner-exit"' &
No --real-url, no --resume-from.
Runner pids: sh wrapper 72206, bun 72208.
Marker files: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/runner-stdout.log and runner-exit
Run folder: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-14T11-40-13-812Z-cmlfh9/

## Owner's real server (read again)
bun 54255 listening 127.0.0.1:7789; lstart Thu  5 Nov 22:13:12 2026 (equals readiness record).
