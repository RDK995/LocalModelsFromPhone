TASK M63zzzp-T5 — make server/scripts/red-test-collect.ts pass the strict typecheck

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two type annotations, no behaviour change; settled by typecheck and the collector's own tests".

Goal:
`cd server && bun run typecheck` fails with exactly two errors in server/scripts/red-test-collect.ts (now type-checked because server/src/jobs/redReplay.ts imports it): line 124 TS7022 (`at` implicitly has type any because of a circular initializer) and line 134 TS7006 (parameter `s` implicitly has type any). Add explicit type annotations so both errors go away, with no behaviour change.

Relevant Requirements:
.harness/requirements.md AC185 (f) ("server typecheck ... pass"); milestone criterion M63zzzp-AC5.

Acceptance Criteria:
- bun run typecheck exits 0.
- Only type annotations (or an equivalent typed local) change; no logic, output or exported signature changes. The committed fixtures stay identical: re-running the CLI into a temp dir (bun run scripts/red-test-collect.ts --evidence ../.harness/evidence/e2e --out <tmp>) gives tests/*.json identical to server/fixtures/red-tests/tests (diff -r empty).

Relevant Files:
- server/scripts/red-test-collect.ts (lines ~115-140)

Files Allowed To Change:
- server/scripts/red-test-collect.ts

Constraints:
- Other uncommitted, unverified work of this milestone is in the tree (server/src/jobs/redReplay*.ts, server/fixtures/red-tests/known-wrong.json, server/scripts/e2e-driver*.ts). Do not touch or undo it.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/red-test-collect.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit, diff -r result)
- Unresolved issues
