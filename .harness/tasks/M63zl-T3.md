TASK M63zl-T3 — the round-log helper and the stubbed dry-run script (FR137, AC134)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new script driving fake Ollama + test server + runner twice (one pass, one planted fail) and a small round-log helper, with new tests; clear oracle".

Goal:
Make the loop's dry run (M63zl-AC3) runnable as one command: a script that, with a STUBBED model, runs the first two test features in turn through the existing runner against a freshly started test server — the first to a PASS, the second to a planted FAIL — and records both runs in the dry run's own round log in the format the routine defines. Plus a small round-log helper (library + CLI) the coordinating session uses to add the later fields (diagnosis path, the question asked, the owner's answer, the fix's milestone) to an entry.

Relevant Requirements:
- .harness/requirements.md lines 1550-1595 (FR135-FR138) and AC134 (line 2622). Read them.
- The routine: /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md — READ IT IN FULL. Its round-log section is the format you implement (file path, header, per-run entry fields, who writes what when). Where the routine says the dry run uses .harness/evidence/e2e/dry-run/, follow it.
- Test features: /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json, and the runner's `--features <file> --name <name>` option plus exported `featureFromFile` in server/scripts/e2e-runner.ts (added by M63zl-T1).

Acceptance Criteria (this task makes the dry run possible; the orchestrator runs it afterwards):
- M63zl-AC3 (support): `cd server && bun run scripts/e2e-dry-run.ts` (default output .harness/evidence/e2e/dry-run/; `--out-dir <dir>` overrides, used by tests) starts a stubbed model and a test server on free loopback ports with temp homes, runs feature 1 of test-features.json (e2e-front-end-screen) through the runner CLI with `--features ... --name ...` to PASS and feature 2 (e2e-word-count) to a planted FAIL, each run folder written under the output dir, and leaves a round log there with two entries (pass, fail) holding every field the routine says is written right after a run (round, feature, run id/folder, code commit, result, the runner's reason, date). Fields written later (diagnosis path, question, answer, fix milestone) are present and empty/"pending" per the routine's format. It stops everything it started and exits 0 when it got exactly one pass then one fail; otherwise exits 1 with a plain message.
- Planted fail: the stub (not the runner, not the server) causes it. Recommended: for the second run the stubbed model never gives a usable scenario proposal, so the server sets job 1 stuck ("The model gave no usable scenario proposal in 3 attempts.") — the same failure the owner's M64 run hit. Any server-reached failure the runner already detects is acceptable if that one is impractical; say which you used.
- Round-log helper server/scripts/e2e-round-log.ts: exported functions to create the log with its header if missing, append a run entry, and set the later fields of an entry found by run id (refusing an unknown run id); a CLI for the session, e.g. `bun run scripts/e2e-round-log.ts set --log <path> --run <run id> --diagnosis <path> --question <text> --answer <text> --milestone <id>` (only the given fields change). The dry-run script uses the library for its two entries.

Relevant Files:
- server/scripts/e2e-runner.ts (read in full); server/scripts/test-server.ts; server/scripts/fake-ollama.ts
- server/scripts/e2e-runner.test.ts and e2e-runner-failures.test.ts (read; DO NOT EDIT): they already start fake Ollama + the test server with temp real-home/test-home and script a full pass (the `reply` function, WORKER turns, proposals, a proxy). COPY what you need into the new script (do not import from test files and do not edit them); a small shared module under server/scripts/ that ONLY your new files import is fine.

Files Allowed To Change:
- server/scripts/e2e-dry-run.ts (new)
- server/scripts/e2e-round-log.ts (new)
- server/scripts/e2e-dry-run.test.ts (new), server/scripts/e2e-round-log.test.ts (new)
- server/scripts/e2e-stub-model.ts (new, optional shared stub script used only by the new files)
- server/scripts/fixtures/e2e/ (new files only)

New tests:
- e2e-round-log.test.ts: create/append/set round trip on a temp log; set on an unknown run id refuses; only given fields change; the header and entry layout match the routine's format.
- e2e-dry-run.test.ts: runs the dry run with `--out-dir <temp>`; asserts exit 0, two run folders each with report.md (one PASS, one FAIL naming the planted reason), the round log with two entries in order (e2e-front-end-screen pass, e2e-word-count fail) and the later fields pending; no request in either run's requests.jsonl to a try-again, re-plan, skip or stop route; nothing contacted 127.0.0.1:7789 (the dry run must not pass --real-url, or must point it at a fake).

Constraints:
- Follow existing patterns; no new dependencies.
- NO existing test file may be edited (owner's standing rule). If one must change, stop and return BLOCKED naming it and why. Do not change e2e-runner.ts, test-server.ts or fake-ollama.ts (if you believe you must, return BLOCKED with why).
- Red, green, refactor: write the new tests first, run them, save the failing output to .harness/evidence/M63zl-T3-red.log, then implement, then tidy.
- NEVER contact 127.0.0.1:7789, never read ~/.phone-models/token, never restart com.harness.server, never use ~/.phone-models-test or port 7799 (use temp homes and free ports). Do not write into .harness/evidence/e2e/ yourself — tests use temp dirs; the orchestrator runs the real dry run later.
- Focused tests only: never run the whole server suite; foreground only.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-round-log.test.ts scripts/e2e-dry-run.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result
- How the planted fail is caused, and the exact reason line the runner printed for it
- For M63zl-AC3 (support): the test name(s) and line numbers asserting it
- Unresolved issues

Addendum (orchestrator, after T2 was accepted):
- Also allowed to change: .harness/e2e/routine.md, ONLY its "Dry run" section (name the command `cd server && bun run scripts/e2e-dry-run.ts`, how the stub is wired, and the round-log helper CLI) and its round-log format section ONLY to add the "Question 2"/"Answer 2" fields the routine's step (2).6 already uses, if your helper supports them. Change nothing else in the routine.
