TASK M51zzk-T0

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: mechanical move of one settled milestone section into its archive file, content unchanged, verified by line counts.

Goal:
Archive the settled milestone M51zzh in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, exactly as every earlier milestone was archived (see M51zzg directly above it as the model).

Steps:
1. Record `wc -l .harness/milestones.md` (before).
2. The section `## M51zzh — ...` runs from its heading line up to (not including) the next heading `## M51zzj — ...`. Copy that whole section, byte for byte, into a new file `.harness/archive/M51zzh.md` (no added or removed lines except a single trailing newline at end of file if needed).
3. In `.harness/milestones.md`, replace the section with the stub form, keeping exactly these parts of it unchanged: the `## M51zzh — ...` heading line, a blank line, the `Status: DONE` line, a blank line, `### Outcome`, a blank line, the Outcome body paragraph(s) exactly as they are (including the `Owns: ... Traces to: ...` line if it is in the Outcome), a blank line, then the line
   Detail: `.harness/archive/M51zzh.md`
   then a blank line before `## M51zzj`. Match M51zzg's stub layout exactly.
4. Record `wc -l` of milestones.md after and of the archive file, and confirm: before - after = (archive lines) - (stub lines) + (lines kept), i.e. every removed line is in the archive file. Use `diff` to confirm the archive file equals the original section (e.g. extract the section from `git show HEAD:.harness/milestones.md`).
5. Run: python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md  (must print OK and exit 0).

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" (lines 55-114).

Acceptance Criteria:
- .harness/archive/M51zzh.md holds the full original M51zzh section unchanged.
- milestones.md keeps only the M51zzh stub (heading, Status, Outcome, Detail pointer); no other milestone changed.
- check-state.py exits 0.

Relevant Files:
- .harness/milestones.md (M51zzg stub ~:1638-1657 as model; M51zzh section ~:1658-1717)

Files Allowed To Change:
- .harness/milestones.md (only the M51zzh section)
- .harness/archive/M51zzh.md (new)

Constraints:
- Do not touch any other section, .harness/state.json, or any other file. Do not summarise or reword anything.
- Do not commit; do not use git stash, reset or checkout of files.

Tests:
wc -l before/after + diff of archive vs `git show HEAD:.harness/milestones.md` section + the check-state.py command above.

Return:
- Summary
- Files changed
- Tests run (with the wc -l numbers)
- Test result
- Unresolved issues
