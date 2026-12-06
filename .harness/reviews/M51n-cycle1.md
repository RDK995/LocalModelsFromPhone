# M51n review, cycle 1

Scope: full milestone, `git diff 3a48e8767833d0d4a6f7d04d90b43137126d2690 HEAD` (HEAD df91e7e, branch m51n-scenario-labels).

Verdict: CHANGES REQUIRED

## Validation (re-run by reviewer at df91e7e)

- `cd server && bun test`: 1111 pass, 0 fail, exit 0. `bun run typecheck`: exit 0.
- `cd mobile && bun test`: 982 pass, 0 fail, exit 0. `bun run typecheck`: exit 0.
- Full output: `.harness/evidence/M51n-review.log`.

## Acceptance criteria

Acceptance Criterion:
M51n-AC1: Through the server API with a scripted fake Ollama, a scenario proposal whose scenarios are all labelled *keeps working* is refused by code and proposed again (the refusal and its reason are in the job record), and an accepted proposal's scenarios carry their labels in the job returned by the API.

Implementation Evidence:
server/src/jobs/scenarios.ts `proposalSchema` (label enum, required), `checkProposal` (label validation, default "new", `NO_NEW_SCENARIO_REASON`); server/src/jobs/jobs.ts proposal loop records `proposal_rejected` event and model-call detail, sends the reason back and proposes again; `proposals[].proposal` carries the labels.

Test Evidence:
server/src/http/jobsScenarioLabels.test.ts: all-keeps_working proposal refused, reason in event and model call and in the second proposal request; accepted proposal's labels in `GET /v1/jobs/:id`; invalid label refused; schema requires label. Unit tests in server/src/jobs/scenarios.test.ts.

Result:
PASS

Acceptance Criterion:
M51n-AC2: Through the server API with a scripted fake Ollama, at the red gate a job whose *new* scenario fails on a `Then` assertion and whose *keeps working* scenario passes is locked; a job whose *keeps working* scenario fails is sent back to the model with that reason and uses one step-definition attempt.

Implementation Evidence:
server/src/jobs/scenarios.ts `renderFeature` writes `@keeps_working` above keeps_working scenarios; server/src/jobs/redGateTypescript.ts (pickle tags) and server/src/jobs/redGatePython.ts (`effective_tags`) require tagged scenarios to pass and emit `keeps_working_failed` with `keepsWorkingDetail` (server/src/jobs/redGate.ts).

Test Evidence:
server/src/http/jobsRedGateLabels.test.ts, TypeScript and Python: lock case (attempt 1 passed, checks_frozen, tag only above the keeps_working scenario); failing keeps_working case (attempt 1 failed naming keeps_working and the scenario, reason in the retry request, exactly 2 step_definitions calls, then locked).

Result:
PASS

Acceptance Criterion:
M51n-AC3: Each approved scenario keeps its label in the job record and in the sign-off data; the app's scenario-approval and sign-off screens show each scenario's label (app tests).

Implementation Evidence:
server/src/jobs/jobs.ts `approved_scenarios.proposal`; server/src/jobs/signOff.ts `signOffView` adds `label`; shared/api.ts `JobProposalView.proposal`, `SignOffView.scenarios[].label`; mobile/src/ui/jobsScreen.ts `pendingProposal` scenario headings and `toSignOffView` lines; mobile/src/app/job/[id].tsx renders `proposal.lines` (315-317) and `s.line` (410-412).

Test Evidence:
server/src/http/jobsSignOffLabels.test.ts (labels in job record and `/sign-off` through to ready_for_sign_off); mobile/src/ui/jobsScreen.test.ts four M51n-AC3 tests; mobile/src/app-routing/jobsScreens.structure.test.ts.

Result:
PASS

Acceptance Criterion:
M51n-AC4: `cd server && bun test && bun run typecheck` exits 0, and the app's test and typecheck commands exit 0.

Implementation Evidence:
n/a

Test Evidence:
Reviewer re-run above: all four commands exit 0.

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The step-definition request still tells the model that every scenario must fail. `NOT_WRITTEN_YET` says "every scenario must fail on a Then assertion", and the system prompt says "The implementation does not exist yet, so the scenarios must fail on an assertion for now." Neither mentions `@keeps_working` scenarios or that they must pass. The diff changed the red gate to require keeps_working scenarios to pass (FR67 as amended, FR80), but it left the instructions to the model that writes the step definitions unchanged, so the gate and the prompt now contradict each other.

Evidence:
server/src/jobs/stepDefinitions.ts:366-371 (`NOT_WRITTEN_YET`) and :492-494 (system prompt in `stepDefinitionsRequest`). The diff does not touch this file. No test checks the step-definition prompt's wording about labels.

Why it matters:
A model that follows its instructions will write keeps_working Then steps that fail. The gate then refuses them as `keeps_working_failed` and uses an attempt. A model that follows the prompt faithfully will keep doing this until the job is stuck. This is the live path that AC51/AC52 (traced by M51n) depend on, and it is the exact run-5 job 05 case this milestone exists to fix ("Greet normally without loud argument"). The fake-Ollama tests do not show the problem because their scripted replies ignore the prompt.

Suggested correction:
In server/src/jobs/stepDefinitions.ts, change `NOT_WRITTEN_YET` and the system prompt to say: scenarios tagged `@keeps_working` describe behaviour the project already has and must PASS now; every other (new) scenario must fail on a Then assertion. Add a unit test in server/src/jobs/stepDefinitions.test.ts (or the AC2 HTTP test, using the captured step-definitions request) asserting that the request names `@keeps_working` and says those scenarios must pass.
