TASK M63zzzs-T0 — archive milestone M63zzzq's detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, checked by cmp and line counts".

Goal:
.harness/milestones.md is over 400 lines. Move the detail of the settled (DONE) milestone M63zzzq into .harness/archive/M63zzzq.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, exactly as earlier milestones were archived (see the M63zzzp entry at ~line 3333 of .harness/milestones.md and .harness/archive/M63zzzp.md as the model).

Relevant Requirements:
Harness state rule (archiving); no product requirement.

Acceptance Criteria:
- .harness/archive/M63zzzq.md holds the full M63zzzq section (from its "## M63zzzq" heading line to the line before "## M63zzzr"), byte-identical to what was in milestones.md (prove with cmp against a copy extracted before editing, e.g. into /tmp).
- In .harness/milestones.md the M63zzzq section keeps only: its heading, blank line, its Status line, blank, "### Outcome", blank, the outcome text unchanged (including any "Owns:" line kept by the model entry, match the M63zzzp entry's shape exactly), blank, "Detail: `.harness/archive/M63zzzq.md`", blank — the same shape as the archived M63zzzp entry.
- No other line of .harness/milestones.md changes (diff shows only the M63zzzq section shrinking). Report wc -l before and after, and that (before - after) reconciles with the archive file's line count minus the retained lines.

Relevant Files:
- .harness/milestones.md (M63zzzq section lines 3345-3405)
- .harness/archive/M63zzzp.md (model)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzq section)
- .harness/archive/M63zzzq.md (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzs-red-climbing-paths); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cmp of the extracted section against .harness/archive/M63zzzq.md; wc -l before/after; git diff --stat .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result (cmp result, wc -l before/after)
- Unresolved issues
