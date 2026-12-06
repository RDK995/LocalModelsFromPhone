TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's text, verified by line counts".

Goal:
Archive the detail of the settled milestone M63zzzzd out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into .harness/archive/M63zzzzd.md, following the archiving rule exactly.

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" (read it first).
- Existing example of the shape: the stub "## M63zzzzc" in milestones.md (~line 3505: heading, blank, "Status: DONE", blank, "### Outcome", blank, outcome text, blank, "Detail: `.harness/archive/M63zzzzc.md`", blank) and .harness/archive/M63zzzzc.md.

Acceptance Criteria:
- .harness/archive/M63zzzzd.md holds the complete M63zzzzd section (from its "## M63zzzzd —" heading line, ~3517, up to but not including the "## M63zzzze —" heading, ~3576) byte-for-byte unchanged.
- In milestones.md that section is replaced by the stub: heading line unchanged, blank, Status line unchanged, blank, "### Outcome", blank, the outcome paragraph(s) unchanged (everything between "### Outcome" and the next "### " heading, trimmed of surrounding blank lines), blank, "Detail: `.harness/archive/M63zzzzd.md`", blank.
- No other line of milestones.md changes (M63zzzze, M63zzzzf and M63zzzzg must not change). Reconcile: (lines before) - (lines after) == (lines of archive file) - (lines of stub); show the numbers.
- The check-state command below exits 0.

Relevant Files:
- .harness/milestones.md
- .harness/archive/M63zzzzc.md (example)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzzd section)
- .harness/archive/M63zzzzd.md (new)

Constraints:
- Follow existing repository patterns. Do not touch .harness/state.json.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; other people's uncommitted files under .harness/evidence/ are not yours.
- Do the move with a short python3 script so the text is copied exactly.
- Never push; never contact 127.0.0.1:7789; never use launchctl; never copy tokens anywhere.
- Other workers are editing server/ files at the same time; do not touch server/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
