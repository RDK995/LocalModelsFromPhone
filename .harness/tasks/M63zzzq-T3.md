TASK M63zzzq-T3 — the e2e runner logs a job question's real wording

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two-line fallback in one function plus one new test".

Goal:
In server/scripts/e2e-runner.ts, answerJobQuestions (~line 418-433) logs and reports `q.question`, but a job question's wording is in its `text` field, so the log shows "undefined". Use `q.text ?? q.question` for the wording in both the say(...) line and the jobQuestionLog line (and widen the local question type to have optional text and question fields).

Relevant Requirements:
.harness/requirements.md FR187 (4) (~line 3206), AC186 (c); milestone criterion M63zzzq-AC3.

Acceptance Criteria:
- A job question with { text: "Which colour?", options: [...] } (no question field) is logged as: job <id> asked question <n> "Which colour?"; ... and the report's "## Job questions" lines show "Which colour?".
- A question with only a question field still shows it (the existing test in scripts/e2e-runner-job-questions.test.ts keeps passing unchanged).
- New test: add a new describe/it block (new test only; do not edit existing expect lines) in server/scripts/e2e-runner-job-questions.test.ts, or a new file server/scripts/e2e-runner-job-question-text.test.ts following that file's stub-server pattern, proving the text field appears in the log and report and the string "undefined" does not.

Relevant Files:
- server/scripts/e2e-runner.ts (~418-433)
- server/scripts/e2e-runner-job-questions.test.ts (pattern)

Files Allowed To Change:
- server/scripts/e2e-runner.ts (answerJobQuestions only)
- server/scripts/e2e-runner-job-questions.test.ts (new tests only) or server/scripts/e2e-runner-job-question-text.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzq-boolean-attribute-check); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner.test.ts && bun run typecheck
(add scripts/e2e-runner-job-question-text.test.ts to the bun test command if you create it)

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit)
- Unresolved issues
