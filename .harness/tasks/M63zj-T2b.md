TASK M63zj-T2b — tighten the run-folder report assertions (M63zj-AC3 wording)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — tests written from assertions this packet states; the runner should need no change unless an assertion exposes a bug.

Context:
M63zj-T2 (packet .harness/tasks/M63zj-T2.md) is committed (66e91f27): server/scripts/e2e-runner.ts writes report.md in its run folder (report lines around e2e-runner.ts:255-275; stages pushed at :106-114 and per job at :200-204; "Where it stopped" line at :266). Its tests in server/scripts/e2e-runner.test.ts check names and substrings, but not these parts of M63zj-AC3: "where it stopped with the server's reason and how long each stage took".

Goal:
Add assertions to the existing run-folder tests in server/scripts/e2e-runner.test.ts:
1. Pass run: report.md has one timing line per planned job — for each job id in feature.json's jobs, a line matching /^- job <id>: \d/ (the runner's format is `- ${name}: ${seconds(ms)}`; adapt the regex to the actual seconds() format) — and timing lines for project, questions, plan and total, each with a number.
2. Pass run: the "Where it stopped" line says the feature reached done (match the line beginning "- Where it stopped:" and that it contains "done").
3. Pass run: the report's result is PASS as a whole line/field (e.g. a line matching /^- Result: PASS$/ or whatever exact field the runner writes — read the code), not a bare substring.
4. Fail run (the existing wrong-token test): the "Where it stopped" line names the stage (e.g. "project" — the run fails at POST /v1/projects) and the report contains the server's reason as the runner recorded it (the failure reason line, containing 401 and the server's error text / the runner's RunFailed reason). Read e2e-runner.ts to find the exact field; assert on that field's line, not a bare substring of the whole report.
5. requests.jsonl: at least one line's response excerpt is at most 2000 characters and an excerpt longer than 2000 is cut — if no response in the run exceeds 2000 characters, add a unit test of the exported excerpt function (export it if needed; no behaviour change) showing a 5000-char string comes back at most ~2000 chars.

Relevant Files:
- server/scripts/e2e-runner.ts, server/scripts/e2e-runner.test.ts

Files Allowed To Change:
- server/scripts/e2e-runner.test.ts
- server/scripts/e2e-runner.ts (only: export an existing helper, or a minimal fix an assertion exposes — say which)

Constraints:
- Do not remove or loosen any existing assertion. Follow the file's patterns.
- Red first where it applies (a deliberately wrong expected value run once is acceptable characterisation evidence if the behaviour already exists — record the output).
- Tests write only to temp folders (always pass --out-dir); afterwards /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e must not exist.
- No other test file is edited. No new dependencies. Do not commit or stash.
- Never contact or restart 127.0.0.1:7789; never use ~/.phone-models or ~/.phone-models-test.
- Do not run the full server suite (~16 min, over the 10-min shell limit). Only the command below, foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary (which assertion covers which numbered item, file:line)
- Files changed
- Tests run (command, exit status, counts, red output)
- Test result
- Unresolved issues
