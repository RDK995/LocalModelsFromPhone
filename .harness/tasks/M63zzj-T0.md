TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of one settled milestone's detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestone M63zzh (Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-115).

In HEAD (commit 85acd476) the M63zzh section is lines 2904-2968 (heading `## M63zzh — The server corrects two mechanical import mistakes ...`, ending just before `## M63zzi —` at line 2969). Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

1. Write the whole section, byte for byte unchanged (heading line through line 2968, the last line before `## M63zzi`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzh.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zzg (read `grep -n -A12 '^## M63zzg' .harness/milestones.md` and copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zzh.md` ``, blank line before the `## M63zzi` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzj section further down (Status and Baseline lines); leave those edits. Do not touch M63zzi, M63zzj or M64.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3496 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2904,2968p' | cmp - .harness/archive/M63zzh.md` reports no difference (exit 0).
- `git diff -- .harness/milestones.md` shows only removal of M63zzh's detail lines plus one `Detail:` pointer line, besides the orchestrator's pre-existing M63zzj Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzg.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzh section only)
- .harness/archive/M63zzh.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Also obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzj-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2904,2968p' | cmp - .harness/archive/M63zzh.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
