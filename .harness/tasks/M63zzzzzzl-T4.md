TASK (M63zzzzzzl T4, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a new deterministic red-stage rule reusing the existing red go-back budget; clear unit + route oracle)

Goal:
FR249 (4) (AC248), milestone criterion M63zzzzzzl-AC4. At red, when the job's approved scenarios name data-testid values and the red test hard-codes a data-testid value or template that is not one of them but shares its first dash-separated word with one, the red test is sent back to red once (the existing red go-back budget) with plain feedback naming the scenario's value. Matching ids, and scenarios naming no test id, keep today's path. Real case: red test used `delete-item-${i}` (getByTestId(`delete-item-${i}`)) while the approved scenarios want delete-button-item1.

Requirement text (verbatim, .harness/requirements.md FR249 (4)):
  At red, when the job's approved scenarios name data-testid values (a step arg of "the page has an element {string} with the attribute {string} set to {string}" with attribute data-testid, or a `[data-testid="..."]` inside a selector arg) and the red test hard-codes a data-testid value or template (in getByTestId / queryByTestId / findByTestId / getAllByTestId or a `[data-testid=...]` selector) that is not one of them but shares its first dash-separated word with one, the red test is sent back to red once (the existing red go-back budget) with plain feedback naming the scenario's value. A red test whose ids match, or a job whose scenarios name no test id, keeps today's path.

Read first (ranges; locate with grep):
- server/src/jobs/jobs.ts: RunContext.redGoBacks (~657), sendRedTestBack / returnTestToRed (~3410-3440), the other go-back at ~4871-4891, and the red-stage acceptance path where other red-stage rules send a red test back with feedback (grep `scenarioClashes`, `ruleFeedback(`, `red_test_send_back`, `reject(`). Put the new check where the red test has just been written and is being judged at the red stage, before it is locked, alongside the existing red-stage send-backs, and use the same budget (a task already in ctx.redGoBacks is not sent back again; the check then keeps today's path).
- server/src/jobs/redRules.ts: how existing rules read the red test text and produce feedback (ruleFeedback / reject codes). Add a new reject code / feedback text in the same style (plain words, names the scenario's value e.g. "The approved checks name the test id delete-button-item1; your test uses delete-item-${i}. Use delete-button-item1."). A new code string is fine; do NOT change any existing prompt text, reply schema or menu phrase.
- How scenarios' step args are stored on the job (grep the step phrase "with the attribute" in server/src) so you can collect the scenario data-testid values.
- Pattern tests: server/src/http/jobsRedScenariosClash.test.ts, server/src/http/jobsRedSendBack.test.ts (route set-up with the fake ollama / fake worker), server/src/jobs/redRules.test.ts (unit style).

Acceptance Criteria:
1. A pure exported function (e.g. in a new server/src/jobs/redTestIds.ts or in redRules.ts) taking the red test text and the approved scenarios' data-testid values returns the clashing scenario value (or null). Unit test: `getByTestId(\`delete-item-${i}\`)` vs ["delete-button-item1"] -> "delete-button-item1"; queryByTestId / findByTestId / getAllByTestId and `[data-testid="delete-item-1"]` selector spellings detected; an id equal to a scenario value -> null; a template whose literal prefix matches a scenario value's form (e.g. `delete-button-item${n}` vs delete-button-item1) -> null; different first word (`remove-item-1` vs delete-button-item1) -> null; no scenario ids -> null.
2. Scenario id collection: from step args of "the page has an element {string} with the attribute {string} set to {string}" where the attribute arg is data-testid (value is the third arg), and from `[data-testid="..."]` inside any selector arg. Unit-tested.
3. Route test (new server/src/http/jobsRedTestIdClash.test.ts): a job whose approved scenarios name delete-button-item1 and whose first red reply uses `delete-item-${i}` is sent back to red once: a red send-back event is recorded and the next red-stage request's feedback contains "delete-button-item1"; the second red reply (correct id) is accepted and the job goes on as today. A second case: matching ids on the first red reply -> no such send-back (today's path).
4. Budget: only once per task (existing redGoBacks set); if the task already went back, today's path.
5. No existing expect line in any file changes. No prompt, reply schema, menu phrase or known-good reply change. No fixture under server/fixtures/ changed.

Red / Green:
Write the unit and route tests first, run them, see them fail (paste the failing lines into .harness/evidence/M63zzzzzzl-T4-red.log), then implement.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts
- server/src/jobs/redTestIds.ts (new, optional)
- server/src/jobs/redTestIds.test.ts (new)
- server/src/http/jobsRedTestIdClash.test.ts (new)
- .harness/evidence/M63zzzzzzl-T4-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.
- Nobody is at the keyboard: never ask a question; anything needing a decision -> return BLOCKED/FAIL with the reason.
- Never commit, never push, never switch branches. Do not touch server/src/jobs/orkerTurn.ts or anything under .harness/evidence/e2e/.
- macOS: there is no `timeout` command; use the Bash tool's own timeout.
- If redReplay or gateCorpus outcomes move because a committed red-test fixture now gets sent back, STOP and return BLOCKED naming the fixture(s) - do not change fixtures or expected outcomes.

Tests (foreground, from server/, each command once with a timeout):
cd server && bun test src/jobs/redTestIds.test.ts src/jobs/redRules.test.ts src/http/jobsRedTestIdClash.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsRedScenariosClashWorkerRuns.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Result (PASS/FAIL/BLOCKED/CONTINUE), Summary, Files changed, Tests run, Test result (pass/fail counts per command, exit status), Red evidence path, where the check sits in jobs.ts (line), the reject code and feedback text, Unresolved issues. If you run low on turns, write .harness/tasks/M63zzzzzzl-T4.handoff.md and return CONTINUE.
