TASK M63zzzzzc-T4 (fix cycle 1; tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: a small isolated pure function with a stated input and output, unit-test oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzc-rules.txt first and follow it exactly.
Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzc-cycle1.md — this task corrects the second OPTIONAL finding (F3: `dispute-reads-outside` fires on a scratch file the test itself writes). Read it there. Another worker is concurrently editing server/src/jobs/jobs.ts, redRules.ts, redRules.test.ts and src/http/jobsRedDispute.test.ts: do not touch them.

Goal:
In server/src/jobs/redDispute.ts, `outsideProjectRead(testFile, testContent, projectRoot)` must not report a read of an outside-project literal path that the same test also writes: a path given as the first string-literal argument of a write call (writeFileSync, writeFile, appendFileSync, mkdirSync, copyFileSync destination (2nd argument), Bun.write) in testContent. Match on the exact literal path string. A read of a different outside path in the same test still fires. Do not change missingUncreatableFile or WRITES_FILES semantics.

Acceptance (new test() blocks in server/src/jobs/redDispute.test.ts; existing blocks unchanged):
- a test that does writeFileSync("/tmp/x.txt", "a") then readFileSync("/tmp/x.txt") -> outsideProjectRead returns null.
- a test that writes "/tmp/x.txt" and reads "/tmp/y.txt" -> still returns non-null (fires).
- the existing positive and negative cases in the file still pass unchanged.

Files Allowed To Change:
- server/src/jobs/redDispute.ts (outsideProjectRead and a small private helper only)
- server/src/jobs/redDispute.test.ts (new test() blocks only)

Constraints: follow existing patterns; no new dependencies; do not weaken tests; never commit.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- bun test src/jobs/redDispute.test.ts
- bun run typecheck

Return: Summary; Files changed; Tests run (each command with pass/fail/expect counts verbatim); Test result; Unresolved issues; RESULT: PASS | FAIL | BLOCKED | CONTINUE.
