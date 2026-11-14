TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — mechanical move of one settled milestone's detail, rule fully stated below.

Goal:
Archive the settled milestone M63zzzzzh out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (currently ~4485 lines, over the 400-line threshold), following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-110).

Relevant Requirements:
Harness state hygiene (no product requirement).

Acceptance Criteria:
- .harness/archive/M63zzzzzh.md contains the M63zzzzzh section (from its `## M63zzzzzh` heading at milestones.md line 3883 up to, not including, the `## M63zzzzzi` heading at line 3937) byte-for-byte unchanged. Use the existing .harness/archive/M63zzzzzg.md as the format example.
- In milestones.md the M63zzzzzh section is reduced to: its heading, `Status: DONE`, `### Outcome` with the outcome text unchanged, and `Detail: \`.harness/archive/M63zzzzzh.md\`` — exactly like the other archived entries in that file (look at how M63zzzzzg's stub looks there).
- No other section of milestones.md changes. Do not touch M63zzzzzi or M63zzzzzj or later.
- Line counts reconcile: (old milestones.md lines) - (new milestones.md lines) = (archived section lines) - (stub lines).
- Do NOT change .harness/state.json.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzzzzg.md (example)
- /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/M63zzzzzh.md (new)

Constraints:
- Follow existing repository patterns. Content moved, never summarised or reworded.
- Do not run git add/commit/stash. Do not touch other files.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md && diff <(git show HEAD:.harness/milestones.md | sed -n '3883,3936p') .harness/archive/M63zzzzzh.md && echo ARCHIVE_OK

Return:
- Summary
- Files changed
- Tests run
- Test result
- Line counts before/after and archived lines
- Unresolved issues
