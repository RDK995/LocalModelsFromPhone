TASK M63zzzw-T0 — archive milestone M63zzzu's detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, checked by cmp and line counts".

Goal:
.harness/milestones.md is over 400 lines. Move the detail of the settled (DONE) milestone M63zzzu into .harness/archive/M63zzzu.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, exactly as earlier milestones were archived (see the M63zzzt entry at line 3381 of .harness/milestones.md and .harness/archive/M63zzzt.md as the model).

Relevant Requirements:
Harness state rule (archiving); no product requirement.

Acceptance Criteria:
- .harness/archive/M63zzzu.md holds the full M63zzzu section (from its "## M63zzzu" heading line, line 3393, to the line before "## M63zzzv", line 3454), byte-identical to what is in `git show HEAD:.harness/milestones.md` (prove with cmp against a copy extracted from HEAD into /tmp; the orchestrator may have an uncommitted edit in the M63zzzw section only - leave it).
- In .harness/milestones.md the M63zzzu section keeps only: its heading, blank line, its Status line, blank, "### Outcome", blank, the outcome text unchanged (including the "Owns:" line, matching the M63zzzt entry's shape exactly), blank, "Detail: `.harness/archive/M63zzzu.md`", blank — the same shape as the archived M63zzzt entry.
- No other line of .harness/milestones.md changes from your edit (the diff shows only the M63zzzu section shrinking, plus any M63zzzw hunk the orchestrator made). Report wc -l before and after, and that (before - after) reconciles with the archive file's line count minus the retained lines.

Relevant Files:
- .harness/milestones.md (M63zzzu section lines 3393-3454)
- .harness/archive/M63zzzt.md (model)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzu section)
- .harness/archive/M63zzzu.md (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; a test server on another port is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files. Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes (no change to any model prompt string).
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ except where Files Allowed To Change says so.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cmp of the section extracted from HEAD against .harness/archive/M63zzzu.md; wc -l before/after; git diff .harness/milestones.md (only the M63zzzu hunk plus any M63zzzw hunk)

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
