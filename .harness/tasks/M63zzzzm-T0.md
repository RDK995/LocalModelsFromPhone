TASK M63zzzzm-T0 — Tier: Cheap (haiku). Routing: tier=Cheap model=haiku reason_code=BOUNDED_LOW_RISK detail="mechanical archive move of one settled milestone's detail"

Goal:
Archive the detail of settled milestone M63zzzzk out of .harness/milestones.md into a new file .harness/archive/M63zzzzk.md, exactly as earlier milestones were archived (see the M63zzzzj entry in .harness/milestones.md and .harness/archive/M63zzzzj.md for the exact shape).

Relevant Requirements:
"Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read that section).

Acceptance Criteria:
- .harness/archive/M63zzzzk.md holds the M63zzzzk section's lines that are removed from milestones.md, byte-for-byte unchanged (same shape as .harness/archive/M63zzzzj.md: compare its first lines to what M63zzzzj kept in place).
- In .harness/milestones.md the M63zzzzk entry keeps its heading, blank line, `Status: DONE`, `### Outcome` and its outcome paragraph, the `Owns:` line, then `Detail: \`.harness/archive/M63zzzzk.md\``, followed by a blank line before the next `## M63zzzzl` heading — matching the M63zzzzj stub's shape exactly.
- No other milestone entry in .harness/milestones.md changes. Line accounting: (lines before) - (lines after) equals (archived lines moved) minus the added Detail/blank lines; report the three numbers.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (M63zzzzk section starts at line 3607, the next heading `## M63zzzzl` is at line 3673; M63zzzzj stub at lines 3595-3606)
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzzzj.md

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/M63zzzzk.md (new)

Constraints:
- Follow existing repository patterns. Move content without summarising it.
- Do not change unrelated behaviour or any other milestone.
- See the session hard rules in .harness/tasks/_M63zzzzm-rules.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -c '^## M' .harness/milestones.md && grep -n 'Detail: `.harness/archive/M63zzzzk.md`' .harness/milestones.md && test -s .harness/archive/M63zzzzk.md && echo OK

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
