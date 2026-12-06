TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - wiring an already-built pure builder into one production file, with unit and job-API tests; clear test oracle.

Goal:
Wire the step-outline builder (server/src/jobs/stepOutlines.ts, committed in T1: `effectiveKeyword`, `stepOutline`, `stepOutlines`, type `StepOutline` with fields keyword/expression/parameters/line/outline) into /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/stepDefinitions.ts for TypeScript jobs (FR151 parts 2-4). Build red, green, refactor: write the failing tests first.

Part 3 - markedSteps (~line 383-404): for language "typescript", a step that is NOT defined is listed with its effective keyword `effectiveKeyword(steps, index)` (index = its position in job.approved_scenarios.plain_text.steps), so an And step after a Then is listed "[new] Then ...". A defined step keeps its written keyword. Python behaviour unchanged (it already uses s.kind).

Part 2 - stepDefinitionsRequest (~line 745): for language "typescript" only, when the new steps have at least one outline, add ONE part to the first user message, placed right after the approved-steps part and the quoted-value rule part (before the pattern-file part):
  `${STEP_OUTLINES_INTRO}\n${outlines.map((o) => o.outline).join("\n\n")}`
where, exported from stepDefinitions.ts:
  export const STEP_OUTLINES_INTRO = "Outlines of the new step definitions, written by the app. Copy each outline's first line unchanged (the keyword, the expression and the parameters), write only the body inside it, and end it with the closing line:";
The outlines are `stepOutlines(steps, (s, i) => <defined>)` where <defined> is EXACTLY the same decision markedSteps makes for that step (library pattern match or !s.new). Share that decision in one helper rather than duplicating the logic. The block depends only on the approved steps and the pre-job library, never on `previous`, so the first user message is identical on every attempt. Python requests are unchanged (no block).

Part 4 - step-matching feedback: unmatchedNewSteps (~line 418) additionally returns `outlines: string[]`: for TypeScript, the `line` of `stepOutline(<the marked step's effective keyword>, m.step.text)` for each unmatched new step, deduplicated, in order; for Python, and in the wildcardAll early return, `[]`. unmatchedStepsReason (~line 536) takes `outlines?: string[]` (optional, so other callers still typecheck) and, when it is non-empty, adds right after the "Step expressions they were compared against:" block and before the LITERAL_SLASH_HINT / DROPPED_QUOTES_HINT lines:
  `Outline lines for the unmatched steps (copy each unchanged and write only the body):\n${outlines.map((o) => `- ${o}`).join("\n")}\n`
Everything else in that message is unchanged, and the hints still fire exactly when they do today. jobs.ts already passes the whole match object (`unmatchedStepsReason(match)`, jobs.ts ~line 1957), so jobs.ts should not need editing.

Unchanged (FR151 (5)): every check, the attempt count, LITERAL_SLASH_HINT, QUOTED_VALUE_HINT, DROPPED_QUOTES_HINT and when they fire, the reply format, the system message, Python, the runner.

New tests (each test name contains its criterion id):
- M63zze-AC3 in server/src/jobs/stepDefinitions.test.ts (use the `stepDefinitionsRequest(job, "typescript", "/nonexistent", "features/f.feature", null, { model: "m", numCtx: 1 }, new Set())` pattern of the existing "quoted step values written as {string} (M63zzc, FR149)" describe near line 450): with steps [Then `the page loads` (new), And `index.html references "/src/main.tsx"` (new)], messages[1].content contains `- [new] Then index.html references "/src/main.tsx"` and not `[new] And`; a But step after a Given gives `- [new] Given ...`; a step with new: false keeps its written keyword (e.g. `- [already defined - do not define again] And ...`).
- M63zze-AC2 unit, same file: the TypeScript request contains STEP_OUTLINES_INTRO and the exact outline `Then("index.html references {string}", (value1: string) => {\n});`; calling it with previous = "some failure" (and previousReply "reply") gives an identical messages[1].content; the Python request for the same job does not contain STEP_OUTLINES_INTRO; a job whose steps are all defined has no block.
- M63zze-AC4 in stepDefinitions.test.ts: unmatchedNewSteps for a TS job with steps [Then `the page loads`, And `the title is "Hello"`] and written text `Then("the heading is Hello", () => {});\n` returns unmatched `['Then the title is "Hello"']` and outlines `['Then("the title is {string}", (value1: string) => {']`; unmatchedStepsReason(r) contains today's text (`Unmatched feature steps:\n- Then the title is "Hello"`) and the outline line; Python returns outlines [].
- M63zze-AC2 job API, in server/src/http/jobsRedGate.test.ts: a new `it` that runs a TypeScript job through the API exactly as the existing tests do (helper `approved(...)`, scripted `replies`, `waitForFrozen`, `requests.slice(from).filter((r) => r.format?.properties?.files)`; see the "a retry succeeds" test near line 258 and "M51za-AC3" near line 280) with a first reply that fails and a second that passes (e.g. [leavesUndefined, good] or [reachesGateUndefined, good]); assert the first step_definitions request's user message (messages[1].content) contains STEP_OUTLINES_INTRO and the outline line of every new step of that fixture (compute the expected lines with stepOutline/effectiveKeyword from the fixture's steps or write them literally, e.g. `Then("the greeting shouts {string}", (value1: string) => {` for the shout fixture), and that attempt 2's messages[1].content is identical to attempt 1's. Add it at the END of the describe block it belongs to, so earlier tests' scripted replies are not disturbed, and make sure it consumes exactly the replies it scripts.
- M63zze-AC2 Python, in server/src/http/jobsRedGatePython.test.ts: a new `it` at the end of its describe, following the existing pattern there (e.g. the test near line 340-350 that reads `first`), asserting the first step_definitions request's user message does not contain STEP_OUTLINES_INTRO.

STOP RULE: no existing expect line in any test file may be changed or removed, and existing tests must keep passing unchanged. If an existing test fails because of this change and the only fix is to change an existing expect line, do NOT change it: stop and return BLOCKED naming the test and the line.

Relevant Requirements:
FR151 (2)-(5), AC149 (b)-(d) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR151'). Milestone M63zze in .harness/milestones.md (grep -n '^## M63zze').

Acceptance Criteria:
- M63zze-AC2, M63zze-AC3, M63zze-AC4 as above.
- M63zze-AC5 (partial): no existing expect line changed; typecheck and focused tests pass.

Relevant Files:
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/stepOutlines.ts (read only; do not change)
- server/src/jobs/stepDefinitions.test.ts
- server/src/http/jobsRedGate.test.ts
- server/src/http/jobsRedGatePython.test.ts
- server/src/jobs/jobs.ts (read only, ~line 1935-1960)

Files Allowed To Change:
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/stepDefinitions.test.ts (new tests only)
- server/src/http/jobsRedGate.test.ts (new tests only)
- server/src/http/jobsRedGatePython.test.ts (new tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Run jobsRedGate.test.ts and jobsRedGatePython.test.ts WHOLE (never filtered with -t; their tests depend on earlier ones). They are slow: run each command once in the FOREGROUND with a long timeout (up to 600000 ms); never background a command, never poll or sleep.
- Do not run the full test suite.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push. Never touch 127.0.0.1:7789 or launchctl. Do not touch .harness/ except writing your worker log under .harness/evidence/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts src/jobs/stepOutlines.test.ts && bun test src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGatePython.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts per command)
- Unresolved issues
