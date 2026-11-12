TASK M63zzzzp-T0 — archive the detail of settled milestones M63zzzzl, M63zzzzm, M63zzzzn

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a mechanical move of text with a fixed format, checked by line counts.

Read first: .harness/tasks/_M63zzzzp-rules.txt (session hard rules; obey all). Do not run any tests; this task touches only .harness/.

Goal:
.harness/milestones.md is over 400 lines. Move the full sections of M63zzzzl, M63zzzzm and M63zzzzn (each from its "## M63zzzz? —"
heading line up to, not including, the next "## M" heading line) into .harness/archive/M63zzzzl.md, .harness/archive/M63zzzzm.md,
.harness/archive/M63zzzzn.md, content byte-for-byte unchanged (each archive file is exactly that section's text). In milestones.md
replace each section with a stub in exactly the format the already-archived M63zzzzk uses (see its stub at "## M63zzzzk —"):
the heading line, blank, "Status: DONE", blank, "### Outcome", blank, the outcome paragraph(s) unchanged, blank, the "Owns: ..."
line unchanged (M63zzzzk's stub keeps it), blank, "Detail: `.harness/archive/M63zzzzl.md`" (resp. m, n), blank.
Do not touch any other milestone (M63zzzzo, M63zzzzp, M64 must stay byte-identical). Do it with a small script (python3) rather than
hand edits.

Acceptance Criteria:
- The three archive files exist and each equals the original section text (verify by re-extracting the section from
  `git show HEAD:.harness/milestones.md` and comparing with cmp or a python equality check; report the result).
- milestones.md: each of the three sections is now a stub in M63zzzzk's format; `git diff .harness/milestones.md` shows changes only
  inside those three sections. Report wc -l before and after, and the line counts of the three archive files; reconcile them
  (removed lines = archive lines - stub lines).

Relevant Files:
- .harness/milestones.md, .harness/archive/M63zzzzk.md (example)

Files Allowed To Change:
- .harness/milestones.md (only the three sections)
- .harness/archive/M63zzzzl.md, .harness/archive/M63zzzzm.md, .harness/archive/M63zzzzn.md (new)

Tests:
- python3 equality check described above; wc -l reconciliation.

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write the check output to .harness/evidence/M63zzzzp-T0-worker.log.
