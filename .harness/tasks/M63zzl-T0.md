TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of one settled milestone's detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestone M63zzj (Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read only that section; locate it with grep -n '^#').

In HEAD (commit 9ab1ecd1) the M63zzj section is lines 2928-2994 (heading `## M63zzj — ...`, ending just before `## M63zzk —` at line 2995). Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

1. Write the whole section, byte for byte unchanged (heading line through line 2994, the last line before `## M63zzk`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzj.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zzi (read `grep -n -A12 '^## M63zzi' .harness/milestones.md` and copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zzj.md` ``, blank line before the `## M63zzk` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzl section further down (Status and Baseline lines); leave those edits. Do not touch M63zzk, M63zzl or M64.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3516 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2928,2994p' | cmp - .harness/archive/M63zzj.md` reports no difference (exit 0).
- `git diff -- .harness/milestones.md` shows only removal of M63zzj's detail lines plus one `Detail:` pointer line, besides the orchestrator's pre-existing M63zzl Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzi.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzj section only)
- .harness/archive/M63zzj.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Also obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzl-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2928,2994p' | cmp - .harness/archive/M63zzj.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
