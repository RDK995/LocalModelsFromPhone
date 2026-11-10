TASK M63zzzu-T0 — archive milestone M63zzzs's detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, checked by cmp and line counts".

Goal:
.harness/milestones.md is over 400 lines. Move the detail of the settled (DONE) milestone M63zzzs into .harness/archive/M63zzzs.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, exactly as earlier milestones were archived (see the M63zzzr entry at about line 3357 of .harness/milestones.md and .harness/archive/M63zzzr.md as the model).

Relevant Requirements:
Harness state rule (archiving); no product requirement.

Acceptance Criteria:
- .harness/archive/M63zzzs.md holds the full M63zzzs section (from its "## M63zzzs" heading line, line 3369, to the line before "## M63zzzt", line 3430), byte-identical to what is in `git show HEAD:.harness/milestones.md` (prove with cmp against a copy extracted from HEAD into /tmp; note the working copy has an unrelated edit in the M63zzzu section only - Status and Baseline lines).
- In .harness/milestones.md the M63zzzs section keeps only: its heading, blank line, its Status line, blank, "### Outcome", blank, the outcome text unchanged (including the "Owns:" line, matching the M63zzzr entry's shape exactly), blank, "Detail: `.harness/archive/M63zzzs.md`", blank — the same shape as the archived M63zzzr entry.
- No other line of .harness/milestones.md changes from your edit (the diff hunk you add shows only the M63zzzs section shrinking). Report wc -l before and after, and that (before - after) reconciles with the archive file's line count minus the retained lines.

Relevant Files:
- .harness/milestones.md (M63zzzs section lines 3369-3430)
- .harness/archive/M63zzzr.md (model)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzs section)
- .harness/archive/M63zzzs.md (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzu-bare-name-task-file); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; test server 127.0.0.1:7799 is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/redTestShape.ts, server/src/jobs/redTestShapeBareName.test.ts; T2: server/src/jobs/redContentBareName.test.ts, server/src/http/jobsRedBareName.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cmp of the section extracted from HEAD against .harness/archive/M63zzzs.md; wc -l before/after; git diff .harness/milestones.md (only the M63zzzs hunk plus the pre-existing M63zzzu Status/Baseline hunk)

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
