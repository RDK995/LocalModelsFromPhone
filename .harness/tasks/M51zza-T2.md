TASK

Goal:
Add replay tests of M51zy jobs 02 and 05's recorded model exchanges through the server API with a scripted fake Ollama, showing each job sent back to the proposer on the second red-gate run with the same mislabel sign (not after 4 step-definition attempts).

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "replay harness over two recorded job records, following the M51zz job-01 replay; needs reading the record format and a real temp project the recorded step definitions run against".

Relevant Requirements:
FR67 (amended, lines 606-629) and AC65 (b) (lines 1232-1243) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md.

Acceptance Criteria:
- M51zza-AC1: A replay of M51zy job 02's recorded model exchange (`.harness/evidence/M51zy/records/02-ts-greet-title.json`) through the server API with a scripted fake Ollama shows the job sent back to the proposer on the second red-gate run in which the same *new* scenario passes before the work (not after 4 step-definition attempts), with a job event and a reason that names the scenario, says it passed before the work although marked new, and includes the trimmed red-gate output. This test fails on the code at c1a14fa.
- M51zza-AC2: A replay of M51zy job 05's recorded model exchange (`.harness/evidence/M51zy/records/05-py-greet-shout.json`) through the server API shows the same send-back on the second red-gate run in which the same *keeps working* scenario fails, with a reason that names the scenario, says it failed although marked keeps working, and includes the trimmed failure output. This test fails on the code at c1a14fa.

Context (decided in task T1, on disk and committed):
- server/src/jobs/jobs.ts now detects mislabel signs from the red gate's structured failures (kind "passed" -> sign new_passed; kind "keeps_working_failed" -> keeps_working_failed), keeps a streak across red-gate runs (attempts that fail before the red gate runs do not count), and on the same sign for the same scenario twice in a row calls sendBackMislabelled(): pushes a job event {kind: "sent_back", detail: 'Scenario "<name>" passed before the work although marked new, on 2 red-gate runs in a row.'} (or "failed although marked keeps working"), marks the superseded proposal with `checks_sent_back`, clears approved_scenarios, and re-runs proposeScenarios. The first proposal after the send-back carries `sent_back: { reasons: [{ scenario, sign, reason }], output }` in the job API (server/src/jobs/jobStore.ts JobProposal).
- T1's API tests are in server/src/http/jobsMislabelSendBack.test.ts (scripted, TypeScript project) — read them for how to drive the API and what to assert.

Relevant Files:
- .harness/evidence/M51zy/records/02-ts-greet-title.json and 05-py-greet-shout.json (top-level keys include project, request, questions, answers, proposals, approved_scenarios, model_calls (entries: at, step, model, duration_ms, outcome, request, reply, ...), events). Read events to see which attempts reached the red gate and what it reported.
- server/src/http/jobsPlanReplay01.test.ts (the M51zz replay of job 01 — copy its approach: read the record from .harness/evidence at test time, serve recorded replies in recorded order by step).
- server/src/http/jobsRedGatePython.test.ts (how a Python project is set up for the real red gate).
- .harness/evidence/M51zy/diagnosis.md (what went wrong in 02 and 05).

Files Allowed To Change:
- server/src/http/jobsMislabelReplay02.test.ts (new)
- server/src/http/jobsMislabelReplay05.test.ts (new)

Constraints:
- Serve the recorded replies in recorded order for every call up to and including the step-definition reply of the second red-gate run that shows the mislabel; the real red gate must run on a real temp project that matches what the recorded job ran against (the recorded project kind and files; derive them from the record and existing fixtures), so the mislabel sign is produced by the red gate, not faked. After the send-back the next model call must be a "proposal" call — capture it (assert its request contains the scenario name / sent-back reason) and reply with a valid proposal plus a passing scenario review (or end the test once the proposal call is seen and the job state is checked; say which in your return).
- Assert: the sent_back event exists with the scenario name and the right words; the send-back happened after exactly 2 red-gate runs (count red_gate events or step_definitions calls served — not 4); the re-offered proposal waiting for the owner carries `sent_back` whose reason names the scenario and whose output contains the trimmed red-gate output; no `stuck`.
- Show each test fails on code at c1a14fa WITHOUT git stash/checkout/reset of the main tree: create a temporary detached worktree (`git worktree add --detach <scratch>/m51zza-c1a14fa c1a14fa`) under /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/ca793a3f-7036-437c-b3cd-1fed12e58713/scratchpad, symlink server/node_modules, copy the two new test files in, run them from its server/ dir, record the failing assertion, then `git worktree remove --force` it. Report the counts.
- Do not modify production code or any existing test. If the replay cannot work without a production change, STOP and return BLOCKED with the exact reason (e.g. the record's red-gate runs do not show the same sign twice in a row).
- Owner instruction: NEVER run the full `bun test`. Only the focused files below, from server/, in the FOREGROUND.
- Do not git commit, git add, git stash. No new dependencies. Do not weaken tests. No live model.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsPlanReplay01.test.ts && bun run typecheck

Return:
- Summary (including which red-gate runs/attempts of each record showed the sign, and how the test project was built)
- Files changed
- Tests run (exact commands, including the c1a14fa red run)
- Test result
- Unresolved issues
