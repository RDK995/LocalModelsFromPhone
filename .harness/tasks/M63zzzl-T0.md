TASK M63zzzl-T0 — archive M63zzzj detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of settled milestone text, verified by line reconciliation".

Goal:
Move the settled milestone M63zzzj's detail out of .harness/milestones.md into a new file .harness/archive/M63zzzj.md, unchanged, following the rule "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md and the shape of previous archives (e.g. look at how an already archived milestone such as M63zzi appears in .harness/milestones.md and in .harness/archive/M63zzi.md, if present; use any recent archived one).

Relevant Requirements:
Archiving rule in the template above. Section "## M63zzzj" in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, lines 3238-3320 (line 3321 is "## M63zzzk").

Specification:
1. Confirm M63zzzj's Status is DONE (if not, stop and report FAIL).
2. Write .harness/archive/M63zzzj.md containing the section's text (heading through the line before "## M63zzzk") byte-for-byte, in the same wrapper format previous archive files use.
3. In milestones.md leave the heading, the Status line, the "### Outcome" block, and a "Detail:" pointer line in the same form previous archived entries use; every other line of the section is removed. Nothing outside the section changes.
4. Reconcile: report wc -l of milestones.md before and after and of the archive file, and show by diff/cmp that the archived lines equal the removed original lines.

Relevant Files:
- .harness/milestones.md
- .harness/archive/ (existing archives for format)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzj section)
- .harness/archive/M63zzzj.md (new)

Constraints:
- Move text, never summarise or reword it.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat -- .harness/milestones.md && wc -l .harness/milestones.md .harness/archive/M63zzzj.md

Return:
- Summary
- Files changed
- Tests run (line counts before/after, cmp result)
- Test result
- Unresolved issues
