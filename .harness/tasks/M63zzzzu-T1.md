TASK M63zzzzu-T1 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: move one settled milestone's detail into an archive file, content unchanged; checked by line counts and cmp)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzu-rules.txt first and follow it exactly.

Goal:
Archive the detail of milestone M63zzzzs (Status DONE) from /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into a new file /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzzzs.md, exactly as earlier milestones were archived (see .harness/archive/M63zzzzr.md and how M63zzzzr appears in milestones.md around line 3690-3701).

Format (copy exactly the existing convention):
- The archive file holds the milestone's `## M63zzzzs — ...` heading line, a blank line, then every line of its section from its `### Architecture` heading up to (not including) the blank line(s) before the next `## ` heading — byte for byte unchanged. Compare with .harness/archive/M63zzzzr.md to confirm the layout (ends with a single trailing newline).
- In milestones.md the section keeps: the heading, `Status: DONE`, `### Outcome` and its text unchanged, then a blank line and `Detail: \`.harness/archive/M63zzzzs.md\``, then the blank line before the next heading — exactly like the M63zzzzr stub.
- The M63zzzzs section starts at milestones.md line 3703; the next heading `## M63zzzzt` is at line 3768.

Acceptance Criteria:
- AC1: .harness/archive/M63zzzzs.md exists; its body (all lines after the heading and blank line) is byte-identical to the removed lines (check with `diff` of the extracted original range against the archive body; save the original range first from `git show HEAD:.harness/milestones.md`).
- AC2: milestones.md differs from HEAD only within the M63zzzzs section; `git diff --stat .harness/milestones.md` shows only deletions plus the one added Detail line (and at most one blank line); every other milestone section is unchanged (`git diff` touches no other section).
- AC3: report `wc -l` of milestones.md before and after and of the archive file, and show they reconcile (before - after + 2 or so stub lines = archive lines - 2 heading lines; state the exact arithmetic).

Relevant Files:
- .harness/milestones.md (lines 3703-3767)
- .harness/archive/M63zzzzr.md (layout to copy)

Files Allowed To Change:
- .harness/milestones.md (M63zzzzs section only)
- .harness/archive/M63zzzzs.md (new)

Constraints:
- Do not touch any other milestone section, state.json or anything outside these two files. Do not summarise or reword anything.

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '3703,3767p' > /tmp/m63zzzzs-orig.txt && wc -l .harness/milestones.md .harness/archive/M63zzzzs.md && git diff --stat -- .harness/milestones.md`
- `cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md`
(No server tests for this task; the replay rule in the rules file does not apply to T1.)

Return:
- Summary; Files changed; commands run with outputs; line-count reconciliation; Terminal status PASS/FAIL/BLOCKED.
