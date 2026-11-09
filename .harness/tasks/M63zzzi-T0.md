TASK M63zzzi-T0 — archive M63zzzg detail

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK - mechanical move of settled text, checkable by line counts and byte comparison.

Goal:
Archive the detail of milestone M63zzzg out of .harness/milestones.md (3837 lines, past the 400-line threshold) into a new file .harness/archive/M63zzzg.md, unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md.

Relevant Requirements:
Harness state-size rule (archive settled milestones). M63zzzg is DONE and is not the most recently settled milestone (M63zzzh is), so it may be archived. Do NOT touch M63zzzf, M63zzzh, M63zzzi, M63zzzj, M64 or any other section.
Routing record: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK.

Acceptance Criteria:
- .harness/archive/M63zzzg.md holds the full M63zzzg section exactly as it was (byte-identical text from the "## M63zzzg —" heading line through the last non-blank line before "## M63zzzh —"). No summarising or rewording.
- In .harness/milestones.md the M63zzzg section keeps only the same shape the already-archived M63zzzf section just above keeps (heading line, blank, "Status: DONE", blank, "### Outcome", blank, its outcome paragraph, blank, the "Owns:" line, blank, "Detail: `.harness/archive/M63zzzg.md`", blank).
- Line counts reconcile: (old milestones.md lines) - (new milestones.md lines) = (lines moved) - (lines kept in place). Report the numbers.
- No other line of milestones.md changes (`git diff .harness/milestones.md` shows only the M63zzzg section, plus the orchestrator's already-present uncommitted M63zzzi Status/Baseline edit, which you must leave as it is).

Relevant Files:
- .harness/milestones.md (M63zzzg starts at line 3202, M63zzzh at 3259)
- .harness/archive/M63zzzf.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/M63zzzg.md (new)

Constraints:
- Move text verbatim; do not summarise. Do not change unrelated content. Never git stash, reset, checkout, restore or clean; never commit; never switch branch.
- Do not touch .harness/state.json.
- Write your log to .harness/evidence/M63zzzi-T0-worker.log.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md && wc -l .harness/milestones.md .harness/archive/M63zzzg.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
