TASK M63zl-T0 — archive M63zj's detail out of .harness/milestones.md

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's detail, verified by line arithmetic and cmp".

Goal:
.harness/milestones.md is 3236 lines (rule: archive settled milestones past ~400). Move the settled milestone M63zj's detail, unchanged, into a new file .harness/archive/M63zj.md, leaving its stub in place exactly in the shape the earlier archived stubs use (look at the M63zi stub, which sits immediately before M63zj in milestones.md: heading, blank, Status line, blank, ### Outcome + its text, the Owns/Traces line if the M63zi stub keeps one, and a `Detail: \`.harness/archive/M63zj.md\`` line).

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones". Read it.

Acceptance Criteria:
- .harness/archive/M63zj.md holds the M63zj section exactly as it is now in .harness/milestones.md (from its "## M63zj" heading up to, not including, the "## M63zk" heading), byte for byte; follow the shape of .harness/archive/M63zi.md for any header it has.
- In milestones.md the M63zj section is replaced by a stub matching the M63zi stub's shape; nothing else in milestones.md changes.
- Line arithmetic reconciles: (old wc -l) - (new wc -l) = (lines of the removed section) - (lines of the stub). Report the three numbers.

Relevant Files:
- .harness/milestones.md (M63zi stub starts at line 2608; M63zj at 2620; M63zk at 2679)
- .harness/archive/M63zi.md (shape reference)

Files Allowed To Change:
- .harness/milestones.md (M63zj section only)
- .harness/archive/M63zj.md (new)

Constraints:
- Do not summarise or reword anything; move bytes. Do not touch .harness/state.json, any other milestone, or anything outside the two files.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | awk '/^## M63zj /{f=1} /^## M63zk /{f=0} f' > /tmp/m63zj-orig.md; diff <(sed -n '/^## M63zj /,$p' .harness/archive/M63zj.md) /tmp/m63zj-orig.md && wc -l .harness/milestones.md && git diff --stat
(If the archive file has a header line before the heading, the sed above skips it; the diff must be empty.)

Return:
- Summary, Files changed, Tests run, Test result, the three line numbers, Unresolved issues
