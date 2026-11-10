TASK M63zzzt-T0 — archive milestone M63zzzr's detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, checked by cmp and line counts".

Goal:
.harness/milestones.md is over 400 lines. Move the detail of the settled (DONE) milestone M63zzzr into .harness/archive/M63zzzr.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, exactly as earlier milestones were archived (see the M63zzzq entry at line 3345 of .harness/milestones.md and .harness/archive/M63zzzq.md as the model).

Relevant Requirements:
Harness state rule (archiving); no product requirement.

Acceptance Criteria:
- .harness/archive/M63zzzr.md holds the full M63zzzr section (from its "## M63zzzr" heading line, line 3357, to the line before "## M63zzzs", line 3417), byte-identical to what is in `git show HEAD:.harness/milestones.md` (prove with cmp against a copy extracted from HEAD into /tmp; note the working copy has an unrelated edit in the M63zzzt section only).
- In .harness/milestones.md the M63zzzr section keeps only: its heading, blank line, its Status line, blank, "### Outcome", blank, the outcome text unchanged (including the "Owns:" line, matching the M63zzzq entry's shape exactly), blank, "Detail: `.harness/archive/M63zzzr.md`", blank — the same shape as the archived M63zzzq entry.
- No other line of .harness/milestones.md changes from your edit (the diff hunk you add shows only the M63zzzr section shrinking). Report wc -l before and after, and that (before - after) reconciles with the archive file's line count minus the retained lines.

Relevant Files:
- .harness/milestones.md (M63zzzr section lines 3357-3417)
- .harness/archive/M63zzzq.md (model)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzr section)
- .harness/archive/M63zzzr.md (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzt-whole-project-last-task); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/planAccept.ts, server/src/jobs/planProjectCommand.ts, server/src/jobs/planAcceptProjectCommand.test.ts; T2: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/settledCommandScenariosPackages.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cmp of the section extracted from HEAD against .harness/archive/M63zzzr.md; wc -l before/after; git diff --stat .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
