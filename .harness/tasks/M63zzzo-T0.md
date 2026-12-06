TASK M63zzzo-T0 — archive M63zzzm detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of settled milestone text, verified by line reconciliation".

Goal:
Move the settled milestone M63zzzm's detail out of .harness/milestones.md into a new file .harness/archive/M63zzzm.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md and the shape of previous archives (see how M63zzzl appears in .harness/milestones.md at lines 3285-3296 and in .harness/archive/M63zzzl.md).

Relevant Requirements:
Archiving rule in the template above. Section "## M63zzzm" in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, lines 3297-3355 (line 3356 is "## M63zzzn"). Re-check these line numbers with grep -n '^## M63zzz' before editing.

Specification:
1. Confirm M63zzzm's Status is DONE (if not, stop and report FAIL).
2. Write .harness/archive/M63zzzm.md containing the section's text (heading through the line before "## M63zzzn") byte-for-byte, in the same wrapper format .harness/archive/M63zzzl.md uses.
3. In milestones.md leave the heading, the Status line, the "### Outcome" block (all its paragraphs, including any "Owns:" line), and a "Detail:" pointer line in the same form the M63zzzl entry uses; every other line of the section is removed. Nothing outside the section changes.
4. Reconcile: report wc -l of milestones.md before and after and of the archive file, and show by diff/cmp that the archived lines equal the original section lines (git show HEAD:.harness/milestones.md gives the original).

Relevant Files:
- .harness/milestones.md
- .harness/archive/M63zzzl.md (format example)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzm section)
- .harness/archive/M63zzzm.md (new)

Constraints:
- Move text, never summarise or reword it.
- .harness/milestones.md has uncommitted orchestrator edits in the M63zzzo section (Status, Baseline); keep them.
- Another task of this milestone is running at the same time in the same tree (in server/). Do not touch its files and do not undo them.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat -- .harness/milestones.md && wc -l .harness/milestones.md .harness/archive/M63zzzm.md

Return:
- Summary
- Files changed
- Tests run (line counts before/after, cmp result)
- Test result
- Unresolved issues
