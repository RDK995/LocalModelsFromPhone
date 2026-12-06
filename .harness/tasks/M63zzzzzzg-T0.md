TASK (M63zzzzzzg T0, Cheap / haiku, reason_code BOUNDED_LOW_RISK)

Goal:
Archive settled milestone M63zzzzzze out of .harness/milestones.md into .harness/archive/M63zzzzzze.md, per the harness archiving rule, content unchanged.

Relevant Requirements:
Harness rule "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read lines 55-130).

Acceptance Criteria:
- .harness/archive/M63zzzzzze.md holds the full M63zzzzzze section (from its "## M63zzzzzze —" heading up to but excluding the "## M63zzzzzzf —" heading) byte-for-byte as it is in milestones.md now, in the same layout as existing archive files (look at .harness/archive/M63zzzzzzda.md and its stub in milestones.md for the pattern).
- In .harness/milestones.md, the M63zzzzzze section is replaced by the stub: its heading line, blank, its Status line, blank, "### Outcome", blank, the outcome text unchanged, blank, "Detail: `.harness/archive/M63zzzzzze.md`", blank — exactly the shape of the M63zzzzzzda stub.
- Nothing else in milestones.md changes (in particular M63zzzzzzf, M63zzzzzzg and M64 sections untouched). Line counts reconcile: old wc -l minus new wc -l equals the archived lines minus the stub lines.
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` exits 0 (run from the repo root).

Relevant Files:
- .harness/milestones.md, .harness/archive/M63zzzzzzda.md (pattern)

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/M63zzzzzze.md (new)

Constraints:
- Move content, never summarise. Do not touch .harness/state.json. Do not commit.
- No tests to run beyond the check-state command.

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary, Files changed, wc -l before/after and archive line count, check-state exit status and output, Unresolved issues
