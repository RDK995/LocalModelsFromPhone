TASK M63zzx-T0 — archive one settled milestone's detail

Tier: Cheap (haiku). Routing: tier=Cheap model=haiku reason_code=BOUNDED_LOW_RISK detail="mechanical move of text, verified by byte comparison"

Goal:
.harness/milestones.md is 3708 lines (limit ~400). Move the detail of the OLDEST settled milestone whose detail is still inline into .harness/archive/<id>.md, content unchanged, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md and the shape of existing files in .harness/archive/ and of already-archived entries in milestones.md (heading, Status, ### Outcome, Detail: pointer left in place).
"Settled" = Status DONE, or closed short of DONE by a recorded human decision. NEVER archive M64 (BLOCKED), M63zzw (most recently settled), M63zzx (active), or any TODO/IN_PROGRESS/REVIEW/BLOCKED/DEFERRED milestone. If the oldest settled inline milestone is short (<40 lines of detail), archive the next oldest as well, up to 3 milestones total.

Relevant Requirements: harness state upkeep (orchestrator rule: archive past ~400 lines).

Acceptance Criteria:
- Each archived milestone's removed lines appear byte-identical in .harness/archive/<id>.md (prove with a diff/cmp you run and quote).
- wc -l before and after reconciles: before - after = removed lines - lines of the left-in-place stub.
- python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md exits 0 (run from /Users/ryankenny/Projects/CodingHarnessv2).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/

Files Allowed To Change:
- .harness/milestones.md (only the archived milestones' sections)
- .harness/archive/<id>.md (new files only)

Constraints:
- Move text, never summarise or reword. Do not touch state.json unless check-state.py requires an as_built/detail field already used by earlier archived entries.
- Do not git commit, stash, checkout or reset. Another worker is editing server/scripts concurrently; do not touch anything outside the allowed files.
- Use a Python script for the move; do not hand-edit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary (which milestones archived, wc -l before/after)
- Files changed
- Tests run
- Test result
- Unresolved issues
