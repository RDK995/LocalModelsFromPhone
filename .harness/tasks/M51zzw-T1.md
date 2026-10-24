TASK M51zzw-T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one pure module change plus call-site switch and tests; the nearest-line fill needs judgement but has a clear test oracle".

Goal:
Check-failure output sent back to the model follows FR69 as amended 2026-10-24: raw output that fits the
4 000-character cap is sent whole (only runs of blank lines collapsed); longer output keeps the selected
lines first and fills the room left under the cap with the unselected lines nearest each failure, in
original order, never exceeding the cap.

Relevant Requirements:
- FR69 (.harness/requirements.md lines 704-718), AC81 (lines 1537-1540).
- Decisions "Owner-approved edits to existing tests" (lines 2472-2483): standing OK covers only edits to
  existing tests that assert behaviour FR69 as amended replaces.

Acceptance Criteria:
- M51zzw-AC1: Automated tests show that check output whose raw text fits the 4 000-character cap is sent
  whole, with only runs of blank lines collapsed.
- M51zzw-AC2: Automated tests show that longer output keeps the selected lines first (failing scenarios and
  steps, assertion blocks with actual and expected values, captured output, stack frames in the task's
  files) and fills the remaining room under 4 000 characters with the unselected lines nearest each
  failure, in their original order, never exceeding the cap; through the server API with a scripted fake
  Ollama, the next worker message after a failed check carries that output.
- M51zzw-AC3: The M51zf, M51zzo and M51zzr trimmed-output tests still find the lines they check.

Design (decided; follow it):
1. In server/src/jobs/trimOutput.ts:
   - Raise `MAX_TRIMMED_CHARS` from 2000 to 4000.
   - KEEP `trimFailureOutput(raw, taskFiles)` exported with its current selection behaviour unchanged
     (it is the selector; existing unit tests in trimOutput.test.ts exercise it and must keep passing
     unedited). It may be refactored internally (e.g. to expose the selected indices) as long as its
     output is identical for the same input and cap.
   - ADD an exported function `failureOutputForModel(raw: string, taskFiles: string[]): string`:
     a. Normalise `\r`, then collapse every run of two or more blank (whitespace-only) lines into one
        blank line. If the result's length <= MAX_TRIMMED_CHARS, return it (whole). Do not otherwise
        alter it (trailing whitespace trim of the whole string is fine).
     b. Otherwise compute the selected line indices exactly as `trimFailureOutput` selects them. If the
        selected lines alone (joined by "\n") are >= the cap, return `trimFailureOutput(raw, taskFiles)`
        (existing behaviour: values reserved, head kept, capped).
     c. Otherwise fill: "failure anchors" are the selected lines that are not stack frames (the failure
        lines, scenario/step headers, assertion value lines, captured output, ruff lines). Rank each
        unselected, non-blank line by its distance (in line count, over the blank-collapsed lines) to the
        nearest anchor; ties broken by original order (earlier first). Stack frames NOT in the task's
        files stay excluded from the fill (they were dropped deliberately). Add ranked lines one by one
        while the total joined length stays <= MAX_TRIMMED_CHARS (skip a line that does not fit and try
        the next, smaller ones may still fit). Emit selected + filled lines in their ORIGINAL order,
        joined by "\n". Result length must never exceed MAX_TRIMMED_CHARS.
     d. If nothing is selected (no anchors), keep the existing fallback (first non-frame lines, capped).
   - Update the module doc comment to describe both functions (M51zzw, FR69 amended 2026-10-24).
2. Switch every production call site that sends or records check-failure output from
   `trimFailureOutput` to `failureOutputForModel`: server/src/jobs/jobs.ts (lines ~2140, 2181, 2305,
   2378, 2449), taskChecks.ts (~197, 232), taskFailFirst.ts (~110), workerActions.ts (~160, 163, 228),
   packageInstall.ts (~94), stepFileChecks.ts (~49-50: use `failureOutputForModel` in place of
   `trimFailureOutput` and keep its existing raw fallback logic and MAX_TRIMMED_CHARS slice).
   After the switch no production file other than trimOutput.ts calls `trimFailureOutput`.
3. New unit tests in a NEW file server/src/jobs/trimOutputFit.test.ts (ids "M51zzw-AC1", "M51zzw-AC2"):
   - AC1: short output (e.g. behave or cucumber-js output with passing steps, node_modules frames,
     banners and 3+ consecutive blank lines) comes back whole: contains the lines `trimFailureOutput`
     would drop, and the blank run is collapsed to one blank line; output equal to the input with only
     blank runs collapsed. Include an exactly-at-cap case (length 4000 returned whole).
   - AC2: output > 4000 chars (a real-looking failure embedded in long noise, failures near the middle
     and near the end): every selected line is present; the unselected lines immediately around each
     failure are present; far-away noise is absent; lines appear in original order; length <= 4000.
     Also: when the selected lines alone exceed the cap, result equals `trimFailureOutput(raw, files)`
     and keeps the assertion value lines.
4. New API test in a NEW file server/src/http/jobsFullerFailureOutput.test.ts, modelled on
   server/src/http/jobsTrimValues.test.ts (real project via createProject, scripted fake Ollama, real
   checks run; nothing stubbed but Ollama). Two cases:
   - fits: a failed check whose raw output is under 4 000 chars — the next worker message
     (`workerRequests()[2]`-style, the user message after the failed check) contains a line the old trim
     dropped (e.g. a passing step line or a banner line) as well as the failure line.
   - longer: a failed check whose raw output exceeds 4 000 chars (e.g. the worker's edit makes a file
     produce many lint or typecheck errors, or a scenario failure with a long captured output) — the next
     worker message contains the selected failure lines and at least one unselected neighbouring line,
     and the failure-output part of the message is <= 4 000 chars (compare against the job record's
     check `output`, which must equal `failureOutputForModel` of the raw output: assert the record's
     output length <= 4000 and that the message contains it).

Relevant Files:
- server/src/jobs/trimOutput.ts, server/src/jobs/trimOutput.test.ts (read; do not edit)
- server/src/http/jobsTrimValues.test.ts, server/src/http/jobsFailureScenarioLines.test.ts,
  server/src/http/jobsLintRuleShown.test.ts (patterns; existing tests)
- call sites listed in step 2

Files Allowed To Change:
- server/src/jobs/trimOutput.ts
- server/src/jobs/trimOutputFit.test.ts (new)
- server/src/http/jobsFullerFailureOutput.test.ts (new)
- server/src/jobs/jobs.ts, server/src/jobs/taskChecks.ts, server/src/jobs/taskFailFirst.ts,
  server/src/jobs/workerActions.ts, server/src/jobs/packageInstall.ts, server/src/jobs/stepFileChecks.ts
  (call-site switch only)
- EXISTING-TEST EDITS, ONLY these two lines and only if they fail solely because the short output is now
  sent whole (behaviour FR69 as amended replaces — standing OK of 2026-10-24):
  server/src/http/jobsFailureScenarioLines.test.ts line 111 (`not.toContain("Given no name is given")`)
  and server/src/http/jobsTrimValues.test.ts line 128 (`not.toContain("node_modules")`). If needed,
  delete only that one assertion line, make it its own separate commit-able change (report it
  separately), and keep every positive assertion in those tests untouched.
  ANY other existing test that fails: do NOT edit it. Stop and report it (test name, failing assertion,
  why) with Result BLOCKED.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Do not edit server/src/jobs/trimOutput.test.ts at all.
- No live action, no server restart, never contact the real Ollama.
- Run tests in the foreground only, never in the background. Never run the full server suite (it takes
  ~16 min and exceeds the 10-minute shell cap). Run the API test files as separate commands.
- Do not touch reports/ or research_notes/ (owner's untracked files). Do not commit; do not git stash.

Tests (run from server/, each as its own command):
- bun test src/jobs/trimOutput.test.ts src/jobs/trimOutputFit.test.ts
- bun test src/http/jobsFullerFailureOutput.test.ts
- bun test src/http/jobsFailureScenarioLines.test.ts
- bun test src/http/jobsTrimValues.test.ts
- bun test src/http/jobsLintRuleShown.test.ts
- bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, exit status, pass/fail counts)
- Test result
- Existing-test edits made (file:line, before, after, reason) or "none"
- Unresolved issues
