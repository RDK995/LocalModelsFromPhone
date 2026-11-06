TASK M63zj-T2 — what each runner run leaves behind (run folder)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — extends the T1 runner with file output and a git log read; bounded, test-verified.

Goal:
Every run of the runner (server/scripts/e2e-runner.ts, built in M63zj-T1) writes its run folder: by default `.harness/evidence/e2e/<run id>/` under the repository root, overridable (a CLI flag and/or option) so tests write to a temp folder.

Relevant Requirements:
- .harness/requirements.md FR136 (read it in full: `grep -n 'FR136' .harness/requirements.md`), AC133 (the "writing the report, records, log and git log to the run's folder" part). Only the run-folder part of FR136 is in scope; the busy check on the real server is M63zk's.
- Milestone: .harness/milestones.md section "## M63zj" (criterion M63zj-AC3).

Acceptance Criteria:
1. (M63zj-AC3) A test (new test cases, in server/scripts/e2e-runner.test.ts or a new file server/scripts/e2e-runner-output.test.ts) shows that a run, started from the command line against a test server with the stubbed model (reuse T1's setup in that file), writes under its run folder:
   - `report.md`: a short plain-words report naming the feature, the code commit (`git rev-parse HEAD` of the repository the runner runs from), pass or fail, where it stopped and the server's reason (on a pass: "done"), and how long each stage took (at least: project, questions, plan, each job, total);
   - the feature record as the server returned it (e.g. `feature.json`, the last GET /v1/features/{id} body) and every job record as the server returned it (e.g. `jobs/<job id>.json`, the last GET /v1/jobs/{id} body for each planned job);
   - the runner's log of every request and answer (e.g. `requests.log` or `requests.jsonl`: method, path, status, timestamp, and the response body or a bounded excerpt of it);
   - the test project's git log (e.g. `git-log.txt`, from `git -C <project folder> log`; the project folder is found from the server's GET /v1/projects entry, or from the test server's projects folder — read-only).
   The test asserts each file exists and contains the named facts (feature name, commit sha, PASS, the stage names, the job ids, at least one logged request line per route used, the kit's initial commit message "Initial commit from the TypeScript starter kit" in the git log).
2. A failing run still writes its folder (report says fail and where it stopped). It is enough here that the writing happens in a `finally`/end path common to pass and fail; a dedicated failure test is M63zk's.
3. The default folder is `<repo root>/.harness/evidence/e2e/<run id>/` with a run id that is unique and sortable (e.g. ISO timestamp plus a short random suffix); the test checks the default path computation (a unit check of the exported function is enough) without writing into the real .harness folder.

Relevant Files:
- server/scripts/e2e-runner.ts and server/scripts/e2e-runner.test.ts (from T1 — read them first)
- server/scripts/test-server.ts (testServerPaths for the projects folder)
- server/scripts/test-server-live-check.ts (how M63zi wrote its report/evidence files — follow that style)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner.test.ts (add cases; do not weaken or remove T1's assertions)
- server/scripts/e2e-runner-output.test.ts (new, optional)
- server/scripts/fixtures/e2e/** (optional)

Constraints:
- Follow existing repository patterns. Build it red, green, refactor: test first, see it fail, then implement.
- HTTP only to the server; reading the test project's git log with `git log` is read-only and allowed. Never edit the project.
- Tests write only to temp folders; never into the real .harness/evidence/e2e/.
- No existing test (other than T1's new file, which you may extend) is edited. Do not introduce dependencies.
- Never contact or restart the owner's real server (127.0.0.1:7789); never use ~/.phone-models or ~/.phone-models-test.
- Do not run the full server suite (~16 minutes, over the 10-minute shell limit). Only the focused command below, foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts scripts/e2e-runner-output.test.ts && bun run typecheck
(If you do not create e2e-runner-output.test.ts, drop it from the command and say so.)

Return:
- Summary
- Files changed
- Tests run (command, exit status, counts; include the red run's failing output)
- Test result
- Unresolved issues
