TASK M63zzt-T0 — Archive settled milestones out of .harness/milestones.md

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — mechanical move of text, verified by line reconciliation and check-state.py.

Common rules: read .harness/tasks/M63zzt-common.txt first and obey it. (No tests of the server are needed for this task.)

Goal:
.harness/milestones.md is ~3635 lines; the harness rule is to archive settled milestones past ~400 lines. Move the detail of M63zzv only to .harness/archive/M63zzv.md, content unchanged, leaving its stub in milestones.md.

Rules (from /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" — read it in full first):
- Settled = `Status: DONE`, or closed short of DONE by a recorded human decision (e.g. DEFERRED/SUPERSEDED with the owner's decision recorded in the milestone). If unsure whether a non-DONE milestone is settled, LEAVE IT in place.
- Archive ONLY M63zzv (Status DONE, settled). NEVER archive anything else: M63zzn (most recently settled), M63zzt (active), M64 and every other milestone stay as they are.
- Stub left in milestones.md for each archived milestone: its `## <id> — <title>` heading, blank line, `Status: <status>` line, blank, `### Outcome`, blank, the outcome text unchanged, blank, `Detail: \`.harness/archive/<id>.md\``.
- The archive file holds the milestone's full section, from its `## ` heading up to (not including) the next milestone's `## ` heading, byte-for-byte. If .harness/archive/<id>.md already exists, do not overwrite it — report it instead and leave that milestone in place.
- Keep the order of milestones in milestones.md unchanged. Do not summarise or reword anything.
- Prefer a small script (python3 -I) over hand edits; put the script outside the repository (e.g. /tmp/m63zzt-archive/) and do not commit it.

Acceptance Criteria:
- Reconciliation: (lines before) = (lines after) + sum over archived milestones of (archive file lines − stub lines); report the numbers.
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` exits 0 after the move (run it before too and report both). If it fails after the move because of archiving, undo your own edit by rewriting milestones.md from your saved original copy (keep a copy at /tmp/m63zzt-archive/milestones.orig.md first) and return FAIL with the output.
- Every section other than M63zzv is byte-identical to before (diff the original copy against the new file: only the M63zzv section changes).

Relevant Files:
- .harness/milestones.md, .harness/archive/, .harness/state.json (read only)

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/*.md (new files only)

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary (list of archived ids, any skipped and why)
- Files changed
- Tests run, Test result (exit status and output)
- Reconciliation numbers
- Unresolved issues
