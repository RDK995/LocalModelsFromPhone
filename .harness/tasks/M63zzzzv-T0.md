TASK M63zzzzv-T0 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: move one settled milestone's detail into an archive file, content unchanged; checked by line counts and diff)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzv-rules.txt first and follow it exactly.

Goal:
Archive the detail of milestone M63zzzzt (Status DONE) from /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md into a new file /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzzzt.md, exactly as earlier milestones were archived (see .harness/archive/M63zzzzs.md and how M63zzzzs appears in milestones.md at lines 3703-3714).

Relevant Requirements:
- Harness state-size rule (milestones.md over ~400 lines: archive settled milestones, content unchanged).

Format (copy exactly the existing convention):
- The archive file holds the milestone's `## M63zzzzt — ...` heading line, a blank line, then every line of its section from its `### Architecture` heading up to (not including) the blank line(s) before the next `## ` heading — byte for byte unchanged. Compare with .harness/archive/M63zzzzs.md to confirm the layout (ends with a single trailing newline).
- In milestones.md the section keeps: the heading, `Status: DONE`, `### Outcome` and its text unchanged, then a blank line and `Detail: \`.harness/archive/M63zzzzt.md\``, then the blank line before the next heading — exactly like the M63zzzzs stub.
- The M63zzzzt section starts at milestones.md line 3715; its `### Architecture` heading is at line 3725; the next heading `## M63zzzzu` is at line 3792.

Acceptance Criteria:
- AC1: .harness/archive/M63zzzzt.md exists; its body (all lines after the heading and blank line) is byte-identical to the removed lines (diff of the extracted original range from `git show HEAD:.harness/milestones.md` against the archive body shows no difference).
- AC2: milestones.md differs from HEAD only within the M63zzzzt section; `git diff .harness/milestones.md` shows only deletions plus the one added Detail line (and at most one blank line); every other milestone section is unchanged.
- AC3: report `wc -l` of milestones.md before (4321) and after and of the archive file, and show they reconcile (state the exact arithmetic).

Relevant Files:
- .harness/milestones.md (lines 3715-3791)
- .harness/archive/M63zzzzs.md (layout to copy)

Files Allowed To Change:
- .harness/milestones.md (M63zzzzt section only)
- .harness/archive/M63zzzzt.md (new)

Constraints:
- Do not touch any other milestone section, state.json or anything outside these two files. Do not summarise or reword anything.
- Another task's worker may run server tests at the same time; it does not touch these files.

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2 && wc -l .harness/milestones.md .harness/archive/M63zzzzt.md && git diff --stat -- .harness/milestones.md`
- `cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md`
(No server tests for this task; the replay rule in the rules file does not apply to T0.)

Return:
- Summary; Files changed; commands run with outputs; line-count reconciliation; Terminal status PASS/FAIL/BLOCKED.
