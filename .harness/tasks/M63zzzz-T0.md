TASK M63zzzz-T0 — archive M63zzzx detail

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — mechanical move of text, verified by line counts.

Goal:
Move the detail of settled milestone M63zzzx (Status DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into a new file /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzzx.md, content unchanged, leaving the standard stub in place.

Relevant Requirements:
Archiving rule in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md ("Archiving settled milestones").

Acceptance Criteria:
- .harness/archive/M63zzzx.md contains the whole M63zzzx section exactly as it was (from its "## M63zzzx" heading line, currently line 3427, up to but not including the "## M63zzzy" heading line, currently 3486), byte-for-byte.
- In milestones.md the M63zzzx section is replaced by exactly: the heading line, blank, "Status: DONE", blank, "### Outcome", blank, the outcome paragraph(s) unchanged, blank, "Detail: `.harness/archive/M63zzzx.md`", blank — matching the existing stubs for M63zzzu/M63zzzv/M63zzzw (see "Detail:" lines ~3403-3425).
- Nothing else in milestones.md changes. Line arithmetic reconciles: (old wc -l) - (new wc -l) == (archived section lines) - (stub lines). Report all four numbers.

Relevant Files:
- .harness/milestones.md
- .harness/archive/M63zzzw.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzx section)
- .harness/archive/M63zzzx.md (new)

Constraints:
- Do not change unrelated text. No git commands that change state (no commit, stash, reset, checkout, restore, clean, push). Do not touch .harness/evidence/**.
- No shell polling loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -c '^## M63zzzx' .harness/milestones.md && grep -n 'Detail: `.harness/archive/M63zzzx.md`' .harness/milestones.md && head -1 .harness/archive/M63zzzx.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
