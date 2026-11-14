TASK M63zzzzzl-T0 — Archive settled milestone M63zzzzzj out of .harness/milestones.md

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: mechanical byte move of one settled milestone section, verified by line counts.

Goal:
Move the detail of the settled (Status: DONE) milestone `## M63zzzzzj` from /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into a new file .harness/archive/M63zzzzzj.md, content unchanged, leaving a stub in milestones.md, exactly as the 325 already-archived milestones are (see e.g. how `## M63zzzzzi` looks in milestones.md and .harness/archive/M63zzzzzi.md).

Relevant Requirements:
Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md lines 55-114 ("Archiving settled milestones").

Acceptance Criteria:
- .harness/archive/M63zzzzzj.md holds the full M63zzzzzj section (from its `## M63zzzzzj` heading up to, not including, the `## M63zzzzzk` heading) byte for byte, in the same form the existing archive files use (compare .harness/archive/M63zzzzzi.md against the M63zzzzzi stub to see whether the archive file holds the whole section including heading/Status/Outcome — copy that convention exactly).
- In milestones.md the M63zzzzzj section becomes: heading line, blank, `Status: DONE`, blank, `### Outcome`, blank, outcome text unchanged, blank, `Detail: \`.harness/archive/M63zzzzzj.md\``, blank — matching the existing stubs' shape exactly.
- No other milestone in milestones.md is touched (in particular M63zzzzzk, M63zzzzzl, M64 are unchanged). .harness/state.json is not touched.
- Record in .harness/evidence/M63zzzzzl-T0-archive.md: `wc -l` of milestones.md before and after, `wc -l` of the archive file, and the reconciliation arithmetic (before − after = archive lines − stub lines, or whatever identity holds given the convention).
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` prints OK.

Relevant Files:
- .harness/milestones.md (M63zzzzzj section starts at line 3907; M63zzzzzk at 3965)
- .harness/archive/M63zzzzzi.md (convention example)

Files Allowed To Change:
- .harness/milestones.md (only the M63zzzzzj section)
- .harness/archive/M63zzzzzj.md (create)
- .harness/evidence/M63zzzzzl-T0-archive.md (create)

Constraints:
- Follow existing repository patterns. Move bytes, do not summarise or reword.
- Do not commit. No git stash/reset/checkout/restore/clean. Do not touch any other file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md && git diff --stat -- .harness/milestones.md && test -s .harness/archive/M63zzzzzj.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
