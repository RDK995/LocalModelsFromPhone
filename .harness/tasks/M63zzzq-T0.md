TASK M63zzzq-T0 — archive milestone M63zzzo's detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, checked by cmp and line counts".

Goal:
.harness/milestones.md is over 400 lines. Move the detail of the settled (DONE) milestone M63zzzo into .harness/archive/M63zzzo.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, exactly as earlier milestones were archived (see M63zzzn at ~line 3309 of .harness/milestones.md and .harness/archive/M63zzzn.md as the model).

Relevant Requirements:
Harness state rule (archiving); no product requirement.

Acceptance Criteria:
- .harness/archive/M63zzzo.md holds the full M63zzzo section (from its "## M63zzzo" heading line to the line before "## M63zzzp"), byte-identical to what was in milestones.md (prove with cmp against a copy extracted before editing, e.g. into /tmp).
- In .harness/milestones.md the M63zzzo section keeps only: its heading, blank line, its Status line, blank, "### Outcome", blank, the outcome text unchanged, blank, "Detail: `.harness/archive/M63zzzo.md`", blank — the same shape as the archived M63zzzn entry.
- No other line of .harness/milestones.md changes (diff shows only the M63zzzo section shrinking). Report wc -l before and after, and that (before - after) reconciles with the archive file's line count minus the retained lines.

Relevant Files:
- .harness/milestones.md (M63zzzo section ~lines 3321-3392)
- .harness/archive/M63zzzn.md (model)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzo section)
- .harness/archive/M63zzzo.md (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzq-boolean-attribute-check); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.

Tests:
cmp of the extracted section against .harness/archive/M63zzzo.md; wc -l before/after; git diff --stat .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result (cmp result, wc -l before/after)
- Unresolved issues
