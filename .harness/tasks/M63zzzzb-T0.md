TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — mechanical move of settled milestone text, verified by line counts.

Goal:
Archive the detail of the two settled milestones M63zzzz and M63zzzza out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into .harness/archive/M63zzzz.md and .harness/archive/M63zzzza.md, following the archiving rule exactly.

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" (read it first).
- Existing examples to copy the shape from: any stub in milestones.md such as "## M63zzzy" (heading, blank, "Status: DONE", blank, "### Outcome", blank, outcome text, blank, "Detail: `.harness/archive/M63zzzy.md`") and its archive file .harness/archive/M63zzzy.md.

Acceptance Criteria:
- .harness/archive/M63zzzz.md holds the complete M63zzzz section (from its "## M63zzzz —" heading line up to, not including, the "## M63zzzzaa —" heading) byte-for-byte unchanged; same for .harness/archive/M63zzzza.md with the M63zzzzaa section (from "## M63zzzzaa —" up to, not including, "## M63zzzzab —"). Note the archive file for milestone M63zzzzaa is named after the milestone id in state.json; check .harness/state.json: if the milestone key there is "M63zzzzaa", name the file M63zzzzaa.md (not M63zzzza.md). Use the exact id from the section heading.
- In milestones.md each of those two sections is replaced by the stub: heading line unchanged, blank, Status line unchanged, blank, "### Outcome", blank, the outcome paragraph(s) unchanged (everything between "### Outcome" and the next "### " heading, trimmed of surrounding blank lines), blank, "Detail: `.harness/archive/<id>.md`", blank.
- No other line of milestones.md changes. Reconcile: (lines before) - (lines after) == (lines of the two archive files) - (lines of the two stubs); show the numbers.
- python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md exits 0 (run from /Users/ryankenny/Projects/CodingHarnessv2).

Relevant Files:
- .harness/milestones.md (sections "## M63zzzz —" ~line 3447 and "## M63zzzzaa —" ~line 3537)
- .harness/archive/M63zzzy.md (example)

Files Allowed To Change:
- .harness/milestones.md (only the two sections named)
- .harness/archive/M63zzzz.md (new)
- .harness/archive/M63zzzzaa.md (new)

Constraints:
- Follow existing repository patterns. Do not change any other milestone, including M63zzzzab and M63zzzzb.
- Do not touch .harness/state.json.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean).
- Do the move with a short python3 script so the text is copied exactly.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
