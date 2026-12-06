TASK M63zzzy-T0 — archive settled milestone M63zzzw's detail to .harness/archive/M63zzzw.md (state-file archiving rule)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one milestone section, verified by line-count reconciliation and check-state.py".

Context:
/Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is over 400 lines. Settled milestones are archived by moving their detail unchanged to .harness/archive/M<n>.md, leaving in place the heading, `Status:` line, `### Outcome` section, and a `Detail:` pointer. Example of an already-archived entry: the `## M63zzzv` section in .harness/milestones.md (heading, blank, Status, blank, ### Outcome + its paragraph(s), blank, `Detail: \`.harness/archive/M63zzzv.md\``, blank) and its archive file .harness/archive/M63zzzv.md (which begins with the full original section, heading included). Rules: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" — read that section and follow it exactly.

Goal:
1. The `## M63zzzw` section (from its `## M63zzzw` heading line up to, not including, the `## M63zzzx` heading line) is copied verbatim, byte for byte, to a NEW file .harness/archive/M63zzzw.md (same shape as .harness/archive/M63zzzv.md).
2. In .harness/milestones.md the M63zzzw section is reduced to exactly: heading line, Status line, the `### Outcome` heading and its body text unchanged, then `Detail: \`.harness/archive/M63zzzw.md\``, with blank lines as in the M63zzzv entry. Nothing else in milestones.md changes. Do NOT touch M63zzzx or M63zzzy.
3. Reconcile: (lines of milestones.md before) - (lines after) equals (lines in archive file) - (lines kept in place, excluding the added Detail line and its blank) — report the numbers. A `diff` of the archive file against the original section (extracted from `git show HEAD:.harness/milestones.md`) must be empty.

Relevant Files:
- .harness/milestones.md
- .harness/archive/M63zzzv.md (example)
- /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md

Files Allowed To Change:
- .harness/milestones.md (the M63zzzw section only)
- .harness/archive/M63zzzw.md (new)

Constraints:
- Never push, never commit, never switch branches; never git stash, reset --hard, checkout -- <path>, restore, clean. Leave all other uncommitted files untouched.
- Never restart com.harness.server, no launchctl; no requests to 127.0.0.1:7789.
- No shell polling loops. Run each command once in the foreground.
- Never copy tokens into any file, log or message.
- No server tests are needed for this task.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md
cd /Users/ryankenny/Projects/CodingHarnessv2 && n1=$(git show HEAD:.harness/milestones.md | grep -n '^## M63zzzw' | cut -d: -f1) && n2=$(git show HEAD:.harness/milestones.md | grep -n '^## M63zzzx' | cut -d: -f1) && git show HEAD:.harness/milestones.md | sed -n "${n1},$((n2-1))p" | diff - .harness/archive/M63zzzw.md

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (exit status per command, line-count reconciliation numbers)
- Unresolved issues
