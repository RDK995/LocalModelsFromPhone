TASK M63zs-T6b — Correction to T6: build/review session wording in the routine matches the real prompt

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: two-bullet wording correction with the exact target text given.

Goal:
In .harness/e2e/routine.md section (4) step 2, the Build and Review bullets claim instructions the sessions are not given (a red/green/refactor instruction; "run the independent review phase"). implementPrompt in server/scripts/e2e-driver-sessions.ts (lines 195-215) gives both the same instruction: "Run exactly one phase of milestone <m> as the implement skill directs, then return. Work on no other milestone." The build prompt's step line is "Step: build milestone <m> (fix loop, FR137 step 4)."; the review prompt's is "Step: review milestone <m> (fix loop, FR137 step 4: independent review)."

Acceptance Criteria:
- The Build bullet (currently lines 181-182) reads exactly:
     - Build: `/harness:implement <milestone>`, with the step line "build milestone <milestone>" and the instruction to run exactly one phase of that milestone as the implement skill directs, work on no other milestone, then return. Limit: 3 hours.
- The Review bullet (currently lines 183-184) reads exactly:
     - Review: `/harness:implement <milestone>`, with the step line "review milestone <milestone> (independent review)" and the same instruction: one phase as the implement skill directs, no other milestone, then return. Limit: 2 hours.
  (Keep the file's existing indentation and line-wrapping style: lines wrapped at about 120 characters, continuation lines indented to align as the surrounding bullets do.)
- No other line in the file changes.

Relevant Files:
- .harness/e2e/routine.md (lines 179-186)
- server/scripts/e2e-driver-sessions.ts (lines 195-215, read only)

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- Use the Edit tool. Do not change any code. Do not commit. Never push; never `git stash`.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -c 'red, green, refactor from the engineering\|run the independent review phase' .harness/e2e/routine.md; grep -n 'step line "build milestone\|step line "review milestone' .harness/e2e/routine.md

(Pass = first count 0, second grep shows two lines.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
