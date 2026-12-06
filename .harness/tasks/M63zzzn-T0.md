TASK M63zzzn-T0 — archive M63zzzl detail

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of settled milestone text, verified by line reconciliation".

Goal:
Move the settled milestone M63zzzl's detail out of .harness/milestones.md into a new file .harness/archive/M63zzzl.md, unchanged, following the rule "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md and the shape of previous archives (see how M63zzzk appears in .harness/milestones.md at lines 3273-3284 and in .harness/archive/M63zzzk.md).

Relevant Requirements:
Archiving rule in the template above. Section "## M63zzzl" in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, lines 3285-3347 (line 3348 is "## M63zzzm").

Specification:
1. Confirm M63zzzl's Status is DONE (if not, stop and report FAIL).
2. Write .harness/archive/M63zzzl.md containing the section's text (heading through the line before "## M63zzzm") byte-for-byte, in the same wrapper format .harness/archive/M63zzzk.md uses.
3. In milestones.md leave the heading, the Status line, the "### Outcome" block, and a "Detail:" pointer line in the same form the M63zzzk entry uses; every other line of the section is removed. Nothing outside the section changes.
4. Reconcile: report wc -l of milestones.md before and after and of the archive file, and show by diff/cmp that the archived lines equal the removed original lines.

Relevant Files:
- .harness/milestones.md
- .harness/archive/M63zzzk.md (format example)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzl section)
- .harness/archive/M63zzzl.md (new)

Constraints:
- Move text, never summarise or reword it.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run commands once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Another task of this milestone is running at the same time in the same tree (in server/). Do not touch its files and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat -- .harness/milestones.md && wc -l .harness/milestones.md .harness/archive/M63zzzl.md

Return:
- Summary
- Files changed
- Tests run (line counts before/after, cmp result)
- Test result
- Unresolved issues
