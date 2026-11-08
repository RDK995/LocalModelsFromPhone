TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of one settled milestone's detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestone M63zzi (Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read only that section; locate it with grep -n '^#').

In HEAD (commit dc4a0d7e) the M63zzi section is lines 2916-2985 (heading `## M63zzi — ...`, ending just before `## M63zzj —` at line 2986). Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

1. Write the whole section, byte for byte unchanged (heading line through line 2985, the last line before `## M63zzj`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzi.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zzh (read `grep -n -A12 '^## M63zzh' .harness/milestones.md` and copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zzi.md` ``, blank line before the `## M63zzj` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzk section further down (Status and Baseline lines); leave those edits. Do not touch M63zzj, M63zzk or M64.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3509 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2916,2985p' | cmp - .harness/archive/M63zzi.md` reports no difference (exit 0).
- `git diff -- .harness/milestones.md` shows only removal of M63zzi's detail lines plus one `Detail:` pointer line, besides the orchestrator's pre-existing M63zzk Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzh.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzi section only)
- .harness/archive/M63zzi.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Also obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzk-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2916,2985p' | cmp - .harness/archive/M63zzi.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
