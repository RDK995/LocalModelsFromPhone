TASK M51zzn-T0

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: mechanical archive move of one settled milestone's detail, content unchanged.

Goal:
Archive milestone M51zzl's detail from /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into a new file /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M51zzl.md, byte-for-byte unchanged, leaving a stub in milestones.md.

Relevant Requirements:
- Harness rule "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read lines 55-120).

Acceptance Criteria:
- .harness/archive/M51zzl.md contains exactly the full text of the `## M51zzl — ...` section from milestones.md (from its `## M51zzl` heading line up to, not including, the `## M51zzm` heading line), unchanged. Look at an existing archive file such as .harness/archive/M51zzk.md (if present) or .harness/archive/M51zzj.md and the stub left for it in milestones.md, and follow that exact shape.
- In milestones.md the M51zzl section is replaced by: its heading line, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, `Detail: \`.harness/archive/M51zzl.md\``, blank — matching the existing stubs (e.g. the M51zzk stub).
- Nothing else in milestones.md changes. Reconcile: (lines before) - (lines after) == (archive file lines) - (stub lines). Report the four numbers.

Relevant Files:
- .harness/milestones.md (M51zzl section starts at the line `## M51zzl — The six-job driver ends the try at once...`)
- .harness/archive/ (existing archive files for the shape)

Files Allowed To Change:
- .harness/milestones.md (only the M51zzl section)
- .harness/archive/M51zzl.md (new)

Constraints:
- Move, do not summarise or reword. Do not touch any other milestone. Do not commit. Do not use git stash. Do not touch .harness/state.json.

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py /Users/ryankenny/Projects/CodingHarnessv2/.harness/state.json --milestones /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md --requirements /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md   (must print OK)
and: git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --stat

Return:
- Summary
- Files changed
- Tests run
- Test result (with the four line counts)
- Unresolved issues
