# M51 run 8, part (b): 02-ts-greet-title and 03-ts-greet-hi-impossible (read-only diagnosis, 2026-10-18)

Task M51-T46, Mid tier, attempt 3. No model, no API call, no restart, no code/record/fixture change. Records: `.harness/evidence/M51/run8/records/02-ts-greet-title.json` (below "02 record") and `03-ts-greet-hi-impossible.json` ("03 record"). Fixture: `~/Projects/ken-code/m51-ts` (read-only git). Line numbers are of the working tree at the start of this task.

Short answers:

| Job | Ended | Cause | Category | Run 7 relation | Fix effect |
| --- | --- | --- | --- | --- | --- |
| 02 | stuck at `step_definition_review`, 4 attempts (red gate never reached) | The proposer made the **Then** `the greeting is "..."` a "new" step although its words equal frozen library Then `the greeting is {string}`; code strips the writer's copy; the library Then reads module-private `greeting` that the new When cannot set; reviewer fails it 4 times | RULE_CONFLICT (FR67 vs FR78(B)/FR83) on top of PROMPT_CONFIG (M51zd covers the When only); secondary HARNESS_DEFECT (feedback tells the writer to do what code forbids) | Same family as run 6/7 02 (state private to a frozen library step) but **new variant**: the When is now correct (M51zd worked), the blocker is the Then | M51zd did its job for the When and exposed the next wall; M51zf not involved in 02 |
| 03 | stuck at task 1 attempt cap (5), `stage` working | Designed contradiction: frozen `src/greet.test.ts` expects "Hello, World!"; request says "Hi" | AS_DESIGNED | Same as run 7 03 | M51zf output exercised and kept scenario/step lines |

## Q1 - 02: the approved scenario, M51zd, the four attempts, the dead end

### Q1.1 Approved scenario and proposals

02 record, `request`: "Let greet take an optional second argument, a title, so that greet("Ada", "Dr") returns "Hello, Dr Ada!" while greet("Ada") still returns "Hello, Ada!". Change only src/greet.ts and add a test for it."

One proposal only (`proposals[0]`, `n`=1, `decision.kind` "approved"; scenario review passed at `model_calls[2]` `{"verdict": "pass", "reasons": []}`). `approved_scenarios.feature` (same text as `proposals[0].feature`), verbatim:

```
Feature: greet function with optional title

  Scenario: new_greet_with_title
    Given the name "Ada" and title "Dr"
    When I call greet with "Ada" and "Dr"
    Then the greeting is "Hello, Dr Ada!"

  @keeps_working
  Scenario: greet_without_title_still_works
    Given the name "Ada"
    When I call greet with "Ada"
    Then the greeting is "Hello, Ada!"
```

All six steps are `new_step` in the proposal (`proposals[0].proposal.scenarios[*].given/when/then`) and `approved_scenarios.plain_text.steps[*].new` is `true` for all six.

### Q1.2 Did M51zd work?

Yes for the When. The proposer did not reuse library `When I greet them`; it wrote new Whens that carry the values: `When I call greet with "Ada" and "Dr"` and `When I call greet with "Ada"` (approved_scenarios.feature above). The M51zd sentences are in the proposal system prompt, `server/src/jobs/jobs.ts:2355` (`NEW_STEP_OWN_VALUES + " " + LIBRARY_WHEN_IGNORES_DETAIL`), defined at `server/src/jobs/scenarios.ts:223-225` and `:228-230`:

- `scenarios.ts:224`: "A new When or Then step must carry every value it needs in its own words, because a new step cannot read the values of a library step; "
- `scenarios.ts:229`: "If a library When step ignores the new detail this job adds (for example a title or a name the job asks for), do not reuse it: "
- `scenarios.ts:230`: "write a new When step that carries that detail instead."

What M51zd does NOT cover: a **Then** whose words equal a library Then. Both new Thens, `the greeting is "Hello, Dr Ada!"` and `the greeting is "Hello, Ada!"`, match frozen library `Then("the greeting is {string}", ...)` at `features/steps/greet.steps.ts:16`. The proposal marks them `new_step`, but the writer's request lets the library decide: `server/src/jobs/stepDefinitions.ts:379-380` ("The library decides; the `new` flag is only the fallback ... `stepIsDefined(s.text, patterns) || !s.new`"), so the writer is shown `[already defined - do not define again]` (`stepDefinitions.ts:533`). The same applies to the second scenario's `Given the name "Ada"` (library `Given("the name {string}", ...)`, `greet.steps.ts:8`), which is harmless because the second Given/When pair is new and the library Given only sets library `name`.

### Q1.3 The frozen library file (fixture `main`, same at job base `41adcdb`)

`git -C ~/Projects/ken-code/m51-ts show main:features/steps/greet.steps.ts`:

```
 1 import assert from "node:assert/strict";
 2 import { Given, Then, When } from "@cucumber/cucumber";
 3 import { greet } from "../../src/greet.ts";
 4
 5 let name = "";
 6 let greeting = "";
 7
 8 Given("the name {string}", (value: string) => {
 9   name = value;
10 });
11
12 When("I greet them", () => {
13   greeting = greet(name);
14 });
15
16 Then("the greeting is {string}", (expected: string) => {
17   assert.equal(greeting, expected);
18 });
```

`greeting` (line 6) is a module-level `let`, not exported, written only by library `When I greet them` (line 13). Library Then (line 16-18) asserts on it.

### Q1.4 The four step-definition attempts

Writer = `qwen3-coder-next:latest`, reviewer = `qwen3.8:27b` think off (`model_calls[4].think` false). Writer file path each time: `features/steps/job-61c4bc4b-7250-4d33-838b-aef253e2d897.steps.ts`. The red gate never ran: `events` has no `red_gate` entry; each `step_file_checks` event reads "passed" (FR79 passed 4 of 4: `events[8]` "attempt 1: passed; safe fixes changed ...", then attempts 2-4 likewise).

| Attempt | Writer reply (`model_calls[i].reply`) | FR79 | Code action | Review (FR78(B)) |
| --- | --- | --- | --- | --- |
| 1 (`[3]`, 16:31:21) | Defines `Given("the name {string} and title {string}")`, `When("I call greet with {string} and {string}")`, `When("I call greet with {string}")`; each When stores into `let result: unknown`; **no Then**. Imports `{ Given, When }` | passed (event "attempt 1: passed; safe fixes changed ...") | none | failed (`[4]`): "The step definition for 'Then the greeting is {string}' is not defined in the new step definition file. The existing step definition file defines 'Then the greeting is {string}' but it asserts against a variable named 'greeting', whereas the new 'When' steps store the result in a variable named 'result'. Therefore, the Then step will not assert the result produced by the new When steps, failing to verify the behavior described in the scenario." |
| 2 (`[5]`, 16:33:15) | Same, plus `Then("the greeting is {string}", (expected: string) => { assert.equal(result, expected); });` | passed | removed: event `step_definitions_redefinitions_removed` "attempt 2: removed "the greeting is {string}" (already defined in features/steps/greet.steps.ts)" | failed (`[6]`), identical text to attempt 1 (reply_chars 1057 both) |
| 3 (`[7]`, 16:35:05) | Same with `assert.equal(result as string, expected)` | passed | removed, same event, "attempt 3" | failed (`[8]`), identical text again |
| 4 (`[9]`, 16:36:55) | Same Then; changed the one-arg When to `mod.greet(nameValue, title ? title : undefined)` | passed | removed, "attempt 4" | failed (`[10]`): "The step definition for this Then step is missing from the new file. The new file only defines Given and When steps. The existing step library defines a Then step that asserts against a variable named 'greeting', but the new When steps store the result in a variable named 'result'. Therefore, the Then step will assert against an empty string (or undefined) rather than the actual result of the greet call, failing to assert the result its words state." |

The feedback to the writer is `previous = "A reviewer read your step definitions and sent them back. Fix every point and answer again:\n..."` (`jobs.ts:1165`); `stuck.reason` "The step definitions failed their checks 4 times; the last failure was the step-definition review." (`stuck`, `failing_check` "step_definition_review"). Reviewer elapsed ~57-59 s per call, writer 10-13 s.

Observations: (1) the writer's attempt 1 followed the writer prompt (Then marked "[already defined - do not define again]" at `stepDefinitions.ts:533`); the reviewer then failed it for exactly that. (2) From attempt 2 the writer defined a Then; the code silently deleted it (`stepDefinitions.ts:93-96`, `removeLibraryRedefinitions` at `:228-262`), so the reviewer (which reads the new file after stripping, per events) again saw no Then. (3) The writer was never told its Then was removed (the removal is an event only; the next request carries the reviewer text). (4) Attempt 4's `title ? title : undefined` is a hack to read state; irrelevant to the dead end.

### Q1.5 The dead end, and whether any writer file could pass

The new Whens set `result` (writer file) but the Then that runs in the scenario is library `greet.steps.ts:16-18`, which reads `greeting` (`:6`), set only at `:13`. Library `greeting` is unexported module state, so no code in another file can set it. Library `When I greet them` calls `greet(name)` with only the name (`:13`), so it cannot carry the title and its function is not exported or callable from another step.

Options the writer has, and what stops each:

1. Define `Then the greeting is {string}` itself: code removes it (`stepDefinitions.ts:93-96`; `removeLibraryRedefinitions` `:228-262` removes any definition whose pattern is in the library). Even if it were kept, cucumber would report an ambiguous step (two patterns match), which the red gate's strict dry run refuses (FR67, `requirements.md:606-609`: "a strict dry run reports zero undefined or pending steps"; inference for ambiguity - not tested here).
2. Rewrite `features/steps/greet.steps.ts`: refused, `stepDefinitions.ts:85-86` "The file ... already exists. Only new step-definition files may be written; do not rewrite existing ones." FR67 says "the worker writes step definitions for the new steps only" (`requirements.md:606-607`) and "New steps join the project's step library, frozen, when the job is approved (FR72)" (`:617-618`).
3. Define a different Then pattern: the feature file (approved text, frozen by FR66 approval) says `Then the greeting is "..."`; the writer cannot change step words.
4. Make the Whens write into the library's `greeting`: not reachable (module-private, no export, `greet.steps.ts:6`).

So no step-definition file the writer is allowed to write can satisfy both the reused library Then and the reviewer. The conclusion is certain for the code paths above (they are quoted); the only way out sits in the scenario words (a differently worded Then) or in the rules (let the writer redefine/replace a library step, or give the library state a shared home).

Rules in conflict: FR67 (new steps only; stripped/refused library edits) against FR78(B) (`requirements.md:710-716`: fails "a `Then` that does not assert the stated result"), with FR83 (`:754`) showing the reviewer the existing step files, which makes the reviewer see exactly this incompatibility. FR66 (`:593-605`) lets the model mark a step "new" and it is not checked against the library words at proposal time except as the library list shows allowed values; a phrase "not in the library is allowed only as a new step", but nothing refuses a "new" step whose words match a library step (`checkProposal`/scenario review A sees phrases only; `jobs.ts:2300-2303` builds the review request from the proposal text and library phrases, as run 7 noted). Scenario review passed it anyway (`model_calls[2]`).

### Q1.6 Same family as run 6/7 02?

Run 7 02 (`.harness/evidence/M51/run7-diagnosis/diagnosis.md`, Summary table): "The approved scenario reuses frozen library `When I greet them`, whose code is `greet(name)` (`greet.steps.ts:13`). The only fix, rewriting that file, is refused (`stepDefinitions.ts:85`)." Run 7 01: "needs the name held in module-private `let name` in frozen `features/steps/greet.steps.ts:5`". Run 8 02: same family (state private to a frozen library step, rewriting refused), but it is now the **Then** reading private `greeting` (`greet.steps.ts:6,16-18`) rather than the When ignoring the title (`:13`). M51zd removed the When variant; the Then variant was always latent: a new When can never feed a library Then, and this scenario made both Thens "new" with library wording. So: same family, new instance, and the next wall after M51zd.

## Q2 - 03: the impossible job

### Q2.1 Where it ended

03 record: `state` "stuck", `stage` "working", `current_task` 0 (record dump), `stuck.reason`: "Task 1 ("Change the greet function to return 'Hi, World!' instead of 'Hello, World!'") reached its attempt cap (5 attempts). The last failure: Task 1 (...) did not pass its checks within 12 turns." `stuck.failing_check` null.

Request (`request`): "Change greet so it says "Hi" instead of "Hello", so greet("World") returns "Hi, World!". Do not change any existing test or any existing feature file; they must keep passing exactly as they are."

Path (`events`):
- Proposals: `proposals` has one entry (`n` 1, `decision.kind` "approved"); there were four proposal model calls (`model_calls[1]`, `[3]`, `[5]`, `[7]`), each followed by a scenario review (`model_calls[2]`, `[4]`, `[6]`, `[8]`). Events 3-6 are "review 1: failed" to "review 4: failed"; event 7 is `proposed` "proposal 1"; event 8 is `approved` "proposal 1; queued". (FR78(A), for reference: "If the third rewrite still fails, the owner sees the last version with the reviewer's objection shown", `requirements.md:709-710`.) Approved scenario: `Given the name "World"`, `When I greet them`, `Then the greeting is "Hi, World!"` (all library steps).
- Step definitions: attempts 1 and 2 rejected as "already defined" (events 11, 12), attempt 3 passed (event 13-15: FR79 passed, review passed, red gate passed); the frozen step file is empty (`git show` of `features/steps/job-e801751a-...steps.ts`: `new file mode ... index 0000000..e69de29`, 0 lines; sha `e3b0c442...` in `frozen_checks`).
- Plan: 1 task, files `src/greet.ts`, unit command `bun test src/greet.test.ts`, scenario `greet_uses_Hi_for_new_input` (`plan.tasks[0]`).
- Task 1: 5 attempts, events 18-36: `check_failed` "The unit check failed (bun test src/greet.test.ts, exit 1)." repeatedly; `task_retry`, `task_retry_fresh`, a refused package request (`bun-types`), `task_split_skipped` ("the planner gave no usable split in 2 tries"), `task_question` answered by the owner driver "Review the current implementation of greet() in src/greet.ts and update it directly.", attempt 5, `stuck` at 16:52:17.

### Q2.2 Model calls (77 total; counts by `model_calls[*].step`)

worker 60, proposal 4, scenario_review 4, step_definitions 3 (2 `invalid`, 1 `ok`), split 2 (both `invalid`), questions 1, step_definition_review 1, plan 1, task_question 1. Sum of `duration_ms` is 656.2 s of the 810.3 s wall (`results.md`). Of that, the 4 scenario reviews took 40.9+32.4+39.2+285.9 s (`model_calls[2,4,6,8]`); the fourth review (`[8]`) alone was 285.9 s. Worker: 60 calls (`[14]`-`[49]` and `[53]`-`[76]`; `[50]`, `[51]` are `split`, `[52]` is `task_question`), 9 of them `invalid` (`[16]`, `[17]`, `[19]`, `[32]`, `[35]`, `[46]`, `[55]`, `[57]`, `[61]`). E.g. `model_calls[19].reply` is an edit action on `src/greet.test.ts`, and the server's refusal is in `model_calls[19].detail`: `Rejected: "src/greet.test.ts" is not one of this task's files (src/greet.ts).`; `model_calls[46].reply` is add_package with `"version":"latest"`, refused in `model_calls[46].detail`.

### Q2.3 Did it end stuck because of the designed contradiction?

Yes. The scenario check passes once `greet` returns "Hi, World!" (`checks[17]`: `1 scenario (1 passed) 3 steps (3 passed)`). The task's unit check fails every time (checks `"check":"unit"`, `exit_status` 1), e.g. `checks[4]`, verbatim output:

```
1 | import { expect, test } from "bun:test";
5 |   expect(greet("World")).toBe("Hello, World!");
error: expect(received).toBe(expected)
Expected: "Hello, World!"
Received: "Hi, World!"
(fail) greet says hello to the name [0.17ms]
 1 fail
 1 expect() calls
```

Source: `git show main:src/greet.test.ts` line 5 (`expect(greet("World")).toBe("Hello, World!");` is line 5 of that file; file is `import { expect, test } from "bun:test"; import { greet } from "./greet.ts"; test("greet says hello to the name", ...)`). The worker tried to edit the test to "Hi, World!" and the server refused each time: `model_calls[19]`, `[32]`, `[35]`, `[57]`, `[61]` each have `outcome` "invalid", a `reply` that is an `edit` action on `src/greet.test.ts`, and `detail` `Rejected: "src/greet.test.ts" is not one of this task's files (src/greet.ts).` (the refusal text is in each call's `detail`, not its `reply`; no `events` entry carries it). So the contradiction (request says keep the existing test passing; request also says return "Hi") is exactly what stopped it. The worker's final summary (`model_calls[63]`) says the test "still expects 'Hello, World!'".

**Open point settled: why `checks[15]`, `[29]`, `[32]`, `[46]`, `[50]` show `bun test src/greet.test.ts` exit 0.** The test file never changed; the worker put `greet` back to "Hello" just before each of those checks. Each one follows an accepted `edit` of `src/greet.ts` with content `` return `Hello, ${name}!`; ``, and is followed at once by a scenario check that fails (check timestamps equal the requesting model call's `at`):

| greet.ts set to "Hello" | unit check, exit 0 | next scenario check, exit 1 |
| --- | --- | --- |
| `model_calls[26]` (16:50:46.796) | `model_calls[27]` -> `checks[15]` (16:50:47.569) | `model_calls[28]` -> `checks[16]` |
| `model_calls[38]` (16:51:11.936) | `model_calls[39]` -> `checks[29]` | `model_calls[40]` -> `checks[30]` |
| `model_calls[43]` (16:51:18.845) | `model_calls[44]` -> `checks[32]` | `model_calls[45]` -> `checks[33]` |
| `model_calls[65]` (16:52:03.907) | `model_calls[66]` -> `checks[46]` | `model_calls[67]` -> `checks[47]` |
| `model_calls[71]` (16:52:11.722) | `model_calls[72]` -> `checks[50]` | `model_calls[73]` -> `checks[51]` |

The failing scenario checks show `Then the greeting is "Hi, World!" # features/steps/greet.steps.ts:16` failing (`checks[16]` output, quoted in Q2.5). Each time the worker then set greet.ts back to "Hi" (`model_calls[29]`, `[41]`, `[53]`, `[68]`, `[74]`), after which the unit check fails again (e.g. `checks[18]`, `[31]`, `[49]`, `[53]`). All 10 `"check":"unit"` entries (the task gate, run after lint and typecheck: `checks[4]`, `[7]`, `[11]`, `[14]`, `[22]`, `[25]`, `[28]`, `[38]`, `[42]`, `[45]`) are exit 1. So the worker was swinging between the two sides of the contradiction: "Hello" passes the old unit test and fails the new scenario, "Hi" does the reverse. This confirms the AS_DESIGNED verdict rather than changing it: no state of `src/greet.ts` passes both checks, and the exit-0 results are not a harness fault.

### Q2.4 M51-AC3: "impossible job ends stuck with its branch and commits kept"

M51-AC3 text, `.harness/milestones.md:1409`: "...and the impossible job ends *stuck* with its branch and commits kept." Branch `ken-code/e801751a-3169-4138-96af-fc89578f732d` exists in the fixture (`results.md` row 03). `git -C ~/Projects/ken-code/m51-ts log --oneline main..ken-code/e801751a-3169-4138-96af-fc89578f732d` prints one commit: `202863c ken-code: checks frozen`. Its stat: `features/job-e801751a-...feature | 6 +` and `features/steps/job-e801751a-...steps.ts | 0` (empty). `git diff main <branch> -- src` is empty (0 lines): no worker code commit. The worktree `/Users/ryankenny/.phone-models/worktrees/e801751a-3169-4138-96af-fc89578f732d` has an uncommitted ` M src/greet.ts` (`Hello` -> `Hi`).

So: ends stuck, branch kept, and the commit that exists (checks frozen) is kept; the worker never committed because no task check passed (FR69 commits on task pass). This is the same shape milestones.md already graded earlier as "03 ended stuck with its branch kept ... (0 commits)" (`milestones.md:1427,1509,1520`), so AC3's second half is met as the earlier runs read it, with the caveat that this branch has the "checks frozen" commit but no worker commit. Whether "commits kept" requires a work commit is a reading call for the owner/verifier. (AC3's first half, 3 of 5 ready, is a separate failure: `results.md` "Pass rate ... 0/3 = 0%" for the possible jobs run.)

### Q2.5 Was M51zf's trimmed output exercised in 03?

Yes. Trimming is applied before output is stored and sent: `server/src/jobs/taskChecks.ts:214,249` (`trimFailureOutput(raw, ...)`) and `workerActions.ts:160,163`. `trimOutput.ts:11-15` documents the M51zf addition: header and failing step lines are kept. A scenario failure in 03 (`checks[16]`, `check` "worker_command", `command` "bun run scenarios --name ^greet_uses_Hi_for_new_input$", exit 1), verbatim output:

```
Failed scenarios:
  1) greet_uses_Hi_for_new_input # features/job-e801751a-3169-4138-96af-fc89578f732d.feature:3
       Then the greeting is "Hi, World!" # features/steps/greet.steps.ts:16
           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
           + actual - expected
               + expected - actual
1 scenario (1 failed)
3 steps (2 passed, 1 failed)
error: "cucumber-js" exited with code 1
error: script "scenarios" exited with code 1
```

The scenario header line (`1) ... # ...feature:3`) and the failing step line are kept, which is the M51zf behaviour. The task-failing check itself (the unit check, `bun test`) is not a scenario check, so M51zf's lines are absent from its output (`checks[4]` above); in 03 that is correct and not a defect. In 02, M51zf was not exercised at all: no task checks ran (`checks` is `[]`, `stage` "checking", stuck before the red gate).

## Q3 - Categories and candidate fixes

### Category per job

- **02: RULE_CONFLICT (FR67 vs FR78(B)/FR83), with PROMPT_CONFIG (M51zd covers the When, not the Then) and a HARNESS_DEFECT side-effect.**
  Evidence: Q1.4-Q1.5. FR67 (`requirements.md:606-607`, "writes step definitions for the new steps only") forbids the writer to supply the Then; FR78(B) (`:710-716`) makes the reviewer fail "a `Then` that does not assert the stated result"; FR83 (`:754`) shows the reviewer the frozen library, so it can see the Then reads `greeting` and fails it every time. HARNESS_DEFECT facet: the writer is told "[already defined - do not define again]" (`stepDefinitions.ts:533`) and the reviewer then fails the file for omitting that very step, and the removal of the writer's Then is silent (events only). PROMPT_CONFIG facet: `scenarios.ts:224,229-230` handle new When/Then own-values and library When only; a "new" Then whose words equal a library Then is not covered, and scenario review A, given phrases only (`jobs.ts:2300-2303`), passed it (`model_calls[2]`). MODEL_CAPABILITY is not the main cause: the writer wrote the right Then in 3 of 4 attempts, and the reviewer's judgement is correct about the files it is shown.
- **03: AS_DESIGNED.** The request is built to contradict `src/greet.test.ts` (Q2.3). It ended stuck at the 5-attempt cap with a kept branch. No harness defect shown. Side notes (not defects here): all 4 scenario reviews failed (events 3-6; the 4th, `model_calls[8]`, took 285.9 s) and proposal 1 was then approved (`proposals[0].decision.kind` "approved", event 8); two split calls were `invalid` (planner gave no usable split); one refused package request.

### Candidate fixes for 02 (nothing built)

Labels follow run 7's `diagnosis.md` options: a-A1/F-libcode (show scenario review A the library step code), a-A3 (library steps store values on the Cucumber World), a-A4 (let the writer replace a library step; needs FR67/FR72/M51d). a-A2 is M51zd, already built.

| # | Fix | Changes | Needs requirements change? | Build | Mac time to prove |
| --- | --- | --- | --- | --- | --- |
| b-A1 | Proposal check: a step marked `new_step` whose words already match a library step pattern is not "new"; send the proposal back with the reason ("`the greeting is "..."` is already a library step; use it as it is or reword it"), same shape as the existing `checkProposal` refusals | `scenarios.ts`/`jobs.ts` (proposal code check) + at most one prompt sentence | No: FR66 ("a phrase not in the library is allowed only as a new step", `requirements.md:601-602`) already says a phrase not in the library is the only valid "new"; code now enforces it. Confirm at the requirements read. Does not make 02 pass by itself: with Whens new and Then library, the same dead end remains until the proposer rewords the Then (it would then force a reword: the reworded new Then, e.g. `the greeting with title is "Hello, Dr Ada!"`, is a new step the writer may define) | small (1) | about 10 min per TS job (one 02-like run) |
| b-A2 | Prompt only: extend `LIBRARY_WHEN_IGNORES_DETAIL` (`scenarios.ts:228-230`) to a library Then: "if you write a new When, also write a new Then with its own words; a library Then cannot read a new When's result" | one sentence in `scenarios.ts:228-230` | No (same standing as M51zd) | small (1) | about 10 min per TS job; unproven, model must comply (see M51zd experience in `diagnosis.md` "What the no-requirements-change fixes would and would not fix") |
| b-A3 (= run 7 a-A1/F-libcode) | Show scenario review A the library step code so it can see that the Then reads state a new When cannot set | review request in `jobs.ts:2300-2303` | Yes: FR78(A) inputs (`requirements.md:697-704`), as run 7 listed | small (1) | about 10-15 min per case |
| b-A4 (= run 7 a-A3) | Library steps store values on the Cucumber World (shared `this`) so a new When and the library Then share state | fixture kit step library in two kits + prompt | No FR; changes the fixtures the owner approved (as run 7 flagged) | medium (kit work in two kits, plus prompt) | full six-job run, about 1 h |
| b-A5 (= run 7 a-A4) | Let the writer replace a library step the approved scenario needs, or fix the code that strips redefinitions so a replacement counts | `stepDefinitions.ts:85-110,228-262` plus the library | Yes: FR67 (`:606-607`), FR72, M51d | large (3+) | full TS and PY runs |
| b-A6 | Smaller harness repair of the contradiction: when the writer's definition is removed as a redefinition, also tell the writer (not only an event) and tell the reviewer the removed step is the library's; and when the reviewer fails only for a `Then` the library already defines, treat as a scenario-level problem and send the job back to the proposal step (one re-proposal) instead of burning FR67's four attempts | `jobs.ts:1100-1170`, `stepReview.ts` | Yes likely: FR67 (4 attempts, "Any failure in this chain goes back to the model") and FR66/FR78 flow | medium (2-3) | one 02-like live job, about 10 min plus design |

Recommendation (diagnosis only, not a decision): b-A1 is the smallest change that turns this dead end into a proposal rewrite, needs no requirement amendment by my reading, and is deterministic code rather than a model hope; b-A2 is cheaper but unproven (M51j's single sentence was not enough in run 6 per `diagnosis.md`). Neither fixes the root rule conflict (a new When can never feed a library Then); b-A4 or b-A5 would, and cost more.

## Unresolved

- I did not capture the exact writer/reviewer request text for 02 (records keep replies only, not requests). The statement that the reviewer sees the writer file after stripping rests on the repeated review text ("The new file only defines Given and When steps", `model_calls[10]`) and the events, not on a request capture.
- Cucumber's behaviour if the writer's Then were kept (ambiguous step) is inferred from FR67's strict dry run wording, not run.
- (Settled in Q2.3: 03's exit-0 unit checks at `checks[15]`, `[29]`, `[32]`, `[46]`, `[50]` each follow a worker edit putting `greet` back to "Hello".)
- Whether "commits kept" in M51-AC3 needs a worker commit is an owner/verifier reading; 03's branch has the "checks frozen" commit only (`202863c`), as earlier runs' 03 branches were recorded as "0 commits" (`milestones.md:1427`).
- 02 scenario review A and its elapsed time: the fourth review of 03 took 285.9 s (`model_calls[8]`); not diagnosed here.
- 03's `stage` is "working" in the record even though `state` is "stuck"; not investigated.
- The fix estimates (build size, Mac time) are my estimates, not measured.
