TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of one settled milestone's detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestone M63zzg (Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-65).

In HEAD (commit c698c118) the M63zzg section is lines 2892-2954 (heading `## M63zzg — A script turns the saved fix-loop test runs into one table ...`, ending just before `## M63zzh —` at line 2955). Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

1. Write the whole section, byte for byte unchanged (heading line through line 2954, the last line before `## M63zzh`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzg.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zzf (read `grep -n -A12 '^## M63zzf' .harness/milestones.md` and copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zzg.md` ``, blank line before the `## M63zzh` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzi section further down (Status and Baseline lines); leave those edits. Do not touch M63zzh, M63zzi or M64.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3480 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2892,2954p' | cmp - .harness/archive/M63zzg.md` reports no difference (exit 0).
- `git diff -- .harness/milestones.md` shows only removal of M63zzg's detail lines plus one `Detail:` pointer line, besides the orchestrator's pre-existing M63zzi Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzf.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzg section only)
- .harness/archive/M63zzg.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Also obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzi-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2892,2954p' | cmp - .harness/archive/M63zzg.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
