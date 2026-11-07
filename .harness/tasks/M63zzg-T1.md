TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a new parser/report script over several file formats with a test file; ordinary implementation.

Goal:
Add a pure, deterministic run-table builder and CLI `server/scripts/e2e-run-table.ts` that turns the saved fix-loop test runs plus the round log into one Markdown table, one row per run, with tests in a new `server/scripts/e2e-run-table.test.ts` over small fixture run folders written into a temp dir. Red → Green → Refactor.

Relevant Requirements:
FR153 parts (1), (2), (3) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines 2027-2058 — read them in full; they are the authority) and AC151 (lines 3245-3254).

Acceptance Criteria:
- M63zzg-AC1: A test over small fixture run folders and a fixture round log shows run-table.md has one row per run, oldest first, with run id/start time, feature, Round, code commit, fix tested (from the previous round-log entry), fix planned, result, stage reached, where it stopped, failure reason, per-job tries (step_definitions calls, step_file_checks, step_match_check, red_gate counts) and fix_kind, and a summary with runs, passes, fails and the most common stop stage (AC151 (a), FR153 (1), (2)).
- M63zzg-AC2: A test shows a missing report.md, malformed feature.json or jobs/*.json, absent diagnosis.json and a run with no round-log entry give empty cells and no crash, folders not named as run ids (driver, dry-run, practice, stdout) are skipped, and a `|` or line break in a value keeps the row on one line (AC151 (b), FR153 (3)).
- M63zzg-AC3: A test shows two builds from the same inputs are byte-identical, and a fake token placed in a fixture's runner.log, requests.jsonl and a job's request body never appears in the output (AC151 (c), (d), FR153 (3)).
Name each test so its title contains the criterion id (e.g. "M63zzg-AC1: ...").

Design (from FR153; follow it):
- Exports: a pure builder `buildRunTable(evidenceDir: string, roundLogPath: string): string` (reads files, returns the table text; no clock, no absolute paths or hostnames in the output, stable sort) and a writer `writeRunTable(evidenceDir: string, roundLogPath: string, outPath?: string): string` (default out `<evidenceDir>/run-table.md`; creates nothing else; returns the path written; throws on write failure — the caller (the driver, a later task) catches). Keep a `main`/CLI path guarded by `import.meta.main` so importing has no side effects. CLI: `cd server && bun run scripts/e2e-run-table.ts [--evidence-dir <dir>] [--round-log <path>] [--out <path>]`, defaults `.harness/evidence/e2e`, `<evidence dir>/round-log.md`, `<evidence dir>/run-table.md`, resolved against the repository root the same way the neighbouring scripts resolve their defaults (see how e2e-driver.ts / e2e-round-log.ts do it).
- Run folders: names matching `^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-z0-9]+$` only; every other entry (driver, dry-run, practice, stdout, files) skipped. Oldest first = sort by name. Start time derives from the run id.
- Columns and sources exactly as FR153 (2) lists. Fix tested = milestone ids at the start of the "Fix milestone" field of the round-log entry just before this run's entry, up to the first "(" or ","; fix planned = same rule on the run's own entry. Stage reached = the last stage under report.md's "How long each stage took" other than total. Where it stopped = report.md "Where it stopped", short. Failure reason = report.md "The server's reason", clipped to a fixed length (pick a constant, e.g. 160 chars, with an ellipsis). Per-job tries: for each jobs/*.json in file name order, counts of step_definitions model calls and of step_file_checks, step_match_check and red_gate events, rendered compactly in one cell. fix_kind from diagnosis.json when present.
- Read the real formats before writing parsers: real run folders exist under /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/ (e.g. 2026-11-07T14-14-05-354Z-25uzzn/ and 2026-11-07T18-03-48-040Z-ye4s3b/: report.md, feature.json, jobs/*.json, git-log.txt, runner.log, diagnosis.json where present) and the round log .harness/evidence/e2e/round-log.md; the round-log format is defined at the end of .harness/e2e/routine.md and parsed/written by server/scripts/e2e-round-log.ts — reuse its parser if it exports one that fits. Read these real files only; do not modify them. Build the test fixtures as small synthetic copies of those shapes in a temp dir (mkdtemp), never pointing tests at the real .harness/evidence folder.
- Summary: number of runs, passes, fails, the most common stop stage with its count, ties broken by name.
- Robustness: any missing/unreadable/malformed file yields an empty cell for the fields it would have supplied, never a throw from buildRunTable. In every cell escape `|` as `\|` and replace CR/LF with a space (or `<br>`), so each run is exactly one line.
- Secrets: copy only the named fields. Never copy request bodies, prompts, headers, runner.log text, requests.jsonl text or any token. The AC3 test plants a fake token string in runner.log, requests.jsonl and a job file's request body and asserts it is absent from the output.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR153 lines 2027-2058; AC151 lines 3245-3254)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-round-log.ts (round-log format/parser)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-runner.ts (writes report.md, feature.json, jobs/*.json — the source of the field names)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-round-log.test.ts and e2e-driver.test.ts (test style: bun:test, temp dirs)
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md (round-log format at the end)

Files Allowed To Change:
- server/scripts/e2e-run-table.ts (new)
- server/scripts/e2e-run-table.test.ts (new)

Constraints:
- Follow existing repository patterns (Bun, TypeScript, bun:test, node:fs).
- Do not change unrelated behaviour. Do not modify any existing file (the driver wiring is a later task).
- Do not introduce dependencies.
- Do not weaken tests.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Another worker edits .harness/milestones.md concurrently; leave .harness alone. server/scripts/e2e-runner-package.test.ts is someone else's uncommitted file — do not touch it.
- Never push. Never touch the owner's server (127.0.0.1:7789) or launchctl. Do not start the fix-loop driver. Do not write into the real .harness/evidence/e2e folder (do not run the CLI against it; if you want to try the CLI, use --out pointing to a temp file).
- No full server suite. No background commands or sleep/poll loops.
- Never copy tokens into any file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-run-table.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
