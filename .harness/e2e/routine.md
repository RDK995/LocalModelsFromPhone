# Automatic end-to-end fix loop: routine

Who reads this: the driver (FR141), which runs the steps of this routine, and whoever maintains it. The driver starts every
step itself. Each judgement step runs in a fresh headless Claude session that is given only the inputs its step names.
Nobody types commands to move the loop along. The owner is told through the round log, and by a phone alert only at a
stop or at the end.

Requirements behind it: `.harness/requirements.md` FR134–FR138 (FR137 as amended 2026-11-07), FR141, AC105, AC132–AC135,
and milestone M63zs-AC4.

## Who runs this: the driver

The loop is run by the driver, `server/scripts/e2e-driver.ts` (FR141). Nobody starts a step by hand, and no step waits for
the owner to type a command. Run these from `server/`:

1. `cd server && bun run scripts/e2e-driver.ts start` starts the loop in the background. It survives the terminal closing,
   keeps the Mac awake with `caffeinate`, prints `driver started: pid <n>` and exits. It refuses to start while a driver
   from the pid file is still alive.
2. `cd server && bun run scripts/e2e-driver.ts stop` ends the current step: the child process running that step is
   stopped (SIGTERM, then SIGKILL after 20 seconds). The loop ends with "stop requested", and the alert is sent. Commits
   already made and the round log are kept. It waits up to 60 seconds and prints `driver stopped`.
3. `cd server && bun run scripts/e2e-driver.ts status` prints running or not running, the pid and the current step. When no
   driver is running it also prints the last outcome.

Options for a first job already planned: `--round <n> --start-at build --milestone <id> --feature <name>`. This starts at
the build step of an existing fix milestone, with Round set to `<n>`. The driver builds and reviews that milestone, then
restarts the test server (see (5)) and re-runs `<name>`. Other start options: `--feature <name>` alone starts the runs at
that feature; with no option the runs start at the first feature in the file.
`--plugin-dir <folder>` names the harness folder every session loads (default `/Users/ryankenny/Tools/AgenticCodingHarness`); the driver will not start, or run a build or review, if that folder lacks the implement skill.

Where its files live, in `.harness/evidence/e2e/driver/`:

- `driver.log`: the driver's own log, one line for each event.
- `driver.pid`: the driver's process id while it runs. Removed when the loop ends.
- `commands.log`: every child process the driver starts, with time, pid, label and command line. A session prompt is shown
  only by its length. No token is ever written.
- `current-step.json`: the step now running (or last run), its start time and the driver's pid.
- `outcome.json`: how the loop ended: the stop kind, the reason, Round and the streak. Written when the loop ends.

The round log is `.harness/evidence/e2e/round-log.md`, and each run's folder is under `.harness/evidence/e2e/`.

The run table is `.harness/evidence/e2e/run-table.md`, one row per run; it is made by `cd server && bun run scripts/e2e-run-table.ts` and the driver refreshes it after every run and every diagnosis.

Who does each part: (1) to (5) below say which part the driver does itself and which is a fresh headless Claude session.
The driver does the process work: it starts and waits for the runner, stops, moves aside and starts the test server, and
writes the round-log fields. Each judgement session has a time limit, set in `SESSION_TIME_LIMITS_MS` in
`server/scripts/e2e-driver-sessions.ts`: diagnose 45 minutes, plan-fix 45 minutes, build 3 hours, review 2 hours. The
runner has a 3-hour limit. A step that passes its limit is killed and counts as not finished.

## Fixed facts

1. Repo root: `/Users/ryankenny/Projects/CodingHarnessv2`. Commands run from `server/` unless a path is given.
2. Test features: `.harness/e2e/test-features.json`. It holds three features, taken in turn in file order:
   `e2e-front-end-screen`, `e2e-word-count`, `e2e-list-screen`. The owner may edit this file. The driver reads it at the
   start of each run. The loop never edits it.
3. Test server (FR134): a second copy of the server on `127.0.0.1` port 7799 (loopback only), home
   `~/.phone-models-test`, token file `~/.phone-models-test/token`. Control it with
   `bun run scripts/test-server.ts <start|stop|restart|status>` from `server/` (options are in the header of
   `server/scripts/test-server.ts`). The loop may start, stop and restart it without asking. Never stop or
   restart it while a runner process is still running. It also has `bun run scripts/test-server.ts move-aside
   --project <name>`, which moves a failed feature's leftovers in the test home aside (see (5), step 3).
4. Owner's real server: `com.harness.server` on `127.0.0.1` port 7789, token file `~/.phone-models/token`.
   The loop never restarts it, and sends it read-only (GET) requests only. The runner's busy check is the only
   contact (FR136). The owner's paused feature `a32f6a77` on it is left alone.
5. Runner (FR135, FR136): `bun run scripts/e2e-runner.ts` from `server/`. Exit status 0 means pass, 1 means fail.
   Its run folder is `.harness/evidence/e2e/<run id>/`.
6. Round log: `.harness/evidence/e2e/round-log.md` (one file; format at the end of this routine).
7. Tokens are never copied into any file, brief, message or command line.
8. How the owner is told: the round log holds every run, step, fix and note. A phone alert goes out only at a stop or at
   the end. The alert is sent by `server/scripts/e2e-alert.ts`, on the channel recorded in `.harness/e2e/driver-alert.md`
   (the ntfy phone app). The alert settings are read at send time from `~/.config/harness-e2e/alert.json`, which lives
   outside the repository. Its contents are never copied into the routine, a log or a message. The alert's wording is
   built by `alertText` in `server/scripts/e2e-driver-core.ts`. It follows `/Users/ryankenny/.claude/CLAUDE.md`, section
   "Ask questions like I'm 10": plain words first, and each choice says what will happen.

## Counters kept during the loop

- **Round**: the number of fixes built into the code so far. Starts at 0. Never more than 5.
- **Streak**: the number of passes in a row on the same code commit. Starts at 0. Features are taken in turn in
  file order, and the turn wraps round: after the last feature in the file comes the first. A fail resets the
  streak to 0. A new code commit (see (5)) resets it to 0.
- **Next feature**: the very first run of the loop starts with the first feature in the file. After a pass, the
  next feature in turn. After a fail, the feature that failed is run again only once a fix has been built and the
  test server restarted on the new code (see (5)); then the loop carries on in turn from it. A busy real server does
  not cause a repeat run: it stops the loop (see Stop).

The end condition is met when the streak equals the number of features in the file (three).

## (1) Run one test feature

The driver does all of this itself. No judgement session runs in (1).

1. Before every step the driver checks the branch. It refuses to run any step on main (or master), or with no branch
   checked out. That stops the loop (see Stop: a step would run on main).
2. The driver writes down the code commit: `git rev-parse HEAD` in the repo root. It also notes the time in UTC.
3. The driver checks the test server with `bun run scripts/test-server.ts status`. If it is not running, it runs `start`.
   Both must exit 0.
4. The driver takes the name of the next feature from the file (see Counters).
5. The driver starts the runner as a child process from `server/`, pointed at the test server, the features file and the
   feature's name, with the owner's real server for the read-only busy check. The run folder is named by the driver. The
   token is passed as a token file, never on the command line. The driver waits for the runner itself, with the 3-hour
   limit. Nothing needs a wait command or a poll from anyone. The driver does not start a second run while one is going.
6. The driver reads the runner's exit status and its one-line result. Exit 0 is a pass, exit 1 is a fail. Any other exit,
   a timeout, or no run folder is a step that did not finish.
7. The driver writes the result fields into the round log now (see the round log format): round, feature, run id, run
   folder, code commit, result, the runner's one-line reason, and the date.
8. On a pass: the streak goes up by 1. If the streak equals the number of features, go to **End condition**. Otherwise run
   the next feature: go back to step 1.
9. On a fail: the streak goes to 0 and the loop goes to **(2)**. A failed run is never run again as it is. Only a
   fix (4) or a stop changes what happens next.
10. If the report says the owner's real server became busy during the run, the driver records that and passes it to the
    diagnosis step in (2). A stall in such a run is not an app failure.

## (2) Diagnose the fail

1. The driver starts a fresh headless Claude session for the diagnosis. It has a 45-minute limit. A session is always new,
   so it has not built or run the code.
2. The session is given only these inputs, and nothing else:
   a. The run folder `.harness/evidence/e2e/<run id>/`: report.md, feature.json, jobs/, requests.jsonl, git-log.txt,
      runner.log and real-server.jsonl.
   b. The code paths the driver names: `server/src` and `server/scripts`. It may read only those and the run folder.
   It is not given the round log, earlier diagnoses, the owner's chat or this routine.
3. The session's prompt says: if report.md says the real server became busy, a stall in that run is not an app failure.
   The session then says so and proposes no app fix for the stall.
4. The session writes exactly two files into the run folder, and no code:
   - `diagnosis.md`, in plain words, with exactly these three headed parts:
     - `## Where it went wrong`
     - `## Why`
     - `## Proposed fix`
     If the cause is the model's answer rather than the code, the session says so under Why. The session prefers a
     deterministic code fix (generate, validate, auto-correct, or remove the failure class in code) over prompt or
     instruction wording. It proposes a prompt-only fix only when no mechanical fix exists, and then says why under
     Proposed fix. If it proposes no fix, it says so under Proposed fix.
   - `diagnosis.json`, shaped `{"fix_proposed": true|false, "real_server_busy": true|false, "phone_update": "<text>", "fix_kind": "code"|"prompt"|"both"|"none", "why_not_code": "<text>"}`.
     `fix_proposed` is true only when diagnosis.md proposes a fix. `real_server_busy` is true when the report says the
     real server became busy and the failure is a stall in that run. `fix_kind` is `"none"` exactly when `fix_proposed`
     is false. `why_not_code` is required and non-empty when `fix_kind` is `"prompt"`.
   The session may commit those two files on the current branch. Nothing else is committed.
5. The driver writes the diagnosis path into the round log entry: `.harness/evidence/e2e/<run id>/diagnosis.md`. If either
   file is missing or `diagnosis.json` is not valid, the step did not finish. `diagnosis.json` is also not valid when
   `fix_kind` is missing or unknown, when it disagrees with `fix_proposed`, or when it is `"prompt"` without a non-empty
   `why_not_code`. It is retried once (see Stop: a step fails to finish twice in a row).
6. If `fix_proposed` is false, the loop stops (see Stop: the diagnosis proposes no fix). If `real_server_busy` is true, the
   loop stops (see Stop: the real server was busy). Both stops are written to the round log and alerted.
7. Otherwise go to **(3)**.

## (3) Plan the fix

1. If Round is 5, the driver does not take a fix. The loop stops at the limit of 5 rounds (see Stop). Otherwise go on.
2. The driver starts a fresh headless Claude session to plan the fix. It has a 45-minute limit.
3. The session's inputs are: the diagnosis `.harness/evidence/e2e/<run id>/diagnosis.md` and its run folder,
   `.harness/requirements.md`, `.harness/milestones.md`, `.harness/state.json`, and the code the fix touches. The
   diagnosis's proposed fix is taken as agreed under the owner's standing OK. The session asks no one.
   A diagnosis with `fix_kind` "code" or "both" is planned as the code change (any wording change only accompanies it). A
   diagnosis with `fix_kind` "prompt" is planned as a prompt or rule change, and the requirements amendment quotes that
   diagnosis's `why_not_code`.
4. First check: if the fix would need an existing test's assertions changed (what a test checks, not only how it is
   written), the session does not plan it. It writes `fix-plan.json` as `{"milestone": null, "stop": "<plain reason>"}`,
   changes nothing else, and stops. The driver then stops the loop at once, without a second attempt. The alert says in plain
   words that the fix would need an existing test's checks changed, gives that reason, and asks whether that should be
   allowed.
5. Otherwise the session does this, in order:
   a. Writes the fix into `.harness/requirements.md` as a dated amendment. It uses the next free FR and AC numbers, or
      amends an existing item the way earlier amendments in that file do. The fix is stated in plain words. The amendment
      names the run, the diagnosis path and the round, and quotes this as its agreement, in exactly these words:
      `FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")`. There is no separate requirements round.
   b. Plans the fix as one milestone. Its id is the next free M63 suffix after the last planned M63 milestone and before
      M64 (for example M63zn). Never renumber an existing milestone. It is added to `.harness/milestones.md` and
      `.harness/state.json` the same way the existing M63 milestones are recorded.
   c. Validates with `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json
      --milestones .harness/milestones.md --requirements .harness/requirements.md` from the repo root. It must pass.
   d. Records the milestone, the agreement and a plain-words note on the run's round log entry, with the helper:
      `cd server && bun run scripts/e2e-round-log.ts set --log <path> --run <run id> --milestone <id> --agreement '<agreement>' --note '<note>'`.
      The note says what failed, the fix being made, that it is built as its own piece of work, and that the same test runs
      again once it is done. It has no file names, identifiers or acronyms. It asks nothing. It goes only to the round log.
   e. Commits its changes (requirements, milestones, state, round log) on the current branch. It never commits on main.
   f. Writes `fix-plan.json` as `{"milestone": "<id>"}`.
6. The driver reads `fix-plan.json`. A milestone id goes on to (4). If the file is not valid, the step did not finish and is
   retried once.
7. The driver writes the milestone id into the round log entry as the Fix milestone field.

## (4) Build and review the agreed fix

1. The driver reads the milestone's Status in `.harness/state.json` after each session. It chooses the next session from
   that Status:
   - Status REVIEW: a review session.
   - Any other status (for example TODO): a build session.
   - Status DONE: the milestone is finished. Go to step 4 below.
   - Status BLOCKED: the loop stops (see Stop: a fix milestone becomes BLOCKED).
2. Each build or review is a fresh headless Claude session that does one phase. The driver starts the next session as its
   Status says. Each session is given only:
   - Build: `/harness:implement <milestone>`, with the step line "build milestone <milestone>" and the instruction to run
     exactly one phase of that milestone as the implement skill directs, work on no other milestone, then return.
     Limit: 3 hours. The build may create and switch to the milestone's work branch; the loop may carry on on that branch
     afterwards, since the driver's branch check refuses only main (or master) or no branch.
   - Review: `/harness:implement <milestone>`, with the step line "review milestone <milestone> (independent review)" and
     the same instruction: one phase as the implement skill directs, no other milestone, then return. Limit: 2 hours.
   - Its only input is the milestone id, as recorded in `.harness/milestones.md` and `.harness/state.json`.
   - Its output is nothing beyond the milestone's Status in `.harness/state.json`, which the driver reads after the session.
3. Each session's rules: focused tests for the milestone and `cd server && bun run typecheck`. If the full server suite is
   needed, it runs only in foreground groups of about 8 files, never in the background. Existing tests' assertions stay
   unchanged. A test edit that keeps the assertions unchanged goes ahead. A fix that needs an existing test's assertions
   changed is BLOCKED. Anything the skill would ask the owner becomes BLOCKED, with the Human Escalation Contract, where the
   skill records it. The session then returns.
4. Once the milestone's Status is DONE, the driver adds 1 to Round and goes to **(5)**.
5. If the milestone uses 8 sessions without reaching DONE, the loop stops (see Stop).
6. Run focused tests only for the fix milestone. Do not run the full server suite once per round. If the milestone's
   batch-end check needs it, run it in foreground groups of files, never in the background.
7. A setup-only fix (routine, test tooling or test data, no app code) is planned, built and reviewed the same way and
   counts as a round.

## (5) Restart the test server on the new code and go back to (1)

The driver does all of this itself. No judgement session runs in (5).

1. The driver confirms that no runner process is still running. It only starts the runner itself, and only from (1).
2. The driver runs `bun run scripts/test-server.ts stop` from `server/`, then `status`. `status` must say not running.
3. The next run is always the re-run of the feature that failed. So the driver runs `bun run scripts/test-server.ts
   move-aside --project <that feature's name>` (the runner names the test project after the feature). It moves that
   project's projects.json entry and project folder, its features, its jobs and their worktrees in the test home to a dated
   folder `~/.phone-models-test/moved-aside/<UTC time>-<name>/`, deleting nothing. It refuses and moves nothing while the
   test server is running. It must exit 0 and print a line starting `moved: ` or `nothing to move: `. That printed line is
   the step's result. The driver does not yet copy it into the round log or the milestone's evidence.
4. The driver runs `start`, then `status`. Both must exit 0. The test server needs no owner's OK for any of this.
5. The driver resets the streak to 0. The next feature is the one that failed: it runs that feature again (this is the
   re-run in FR137). Then the loop carries on in turn from it, wrapping round the file. Go back to **(1)**.

## End condition

The loop has reached its goal when all three features pass one after another on the same code commit (streak equal to
three). The driver then:

1. Writes the round log's end line, and sends the phone alert. The alert says in plain words that the three features passed
   one after another, and asks for the OK to restart the owner's real server for the final phone run (AC105, milestone
   M64). The alert gives two choices: Yes, restart it for the phone run; No, not yet. The commit and the run ids are in the
   round log, not in the alert.
2. The answer, when the owner gives it, is written into the round log word for word.
3. The final phone run is the owner's, on the phone. The loop never restarts the real server itself; only the owner's yes
   lets that restart happen.

## Stop

The driver stops the loop, and sends one phone alert, when any of these holds. Each is written to the round log, and the
loop writes its end line and `outcome.json`:

- the owner runs the stop command (`e2e-driver.ts stop`): the loop ends with "stop requested";
- the end condition is met (see End condition), with the owner's answer to the restart question in the round log;
- a diagnosis proposes no fix (see (2), step 6);
- a diagnosis says the real server was busy (see (2), step 6);
- a fix milestone becomes BLOCKED in the harness (see (4), step 1);
- a fix needs an existing test's assertions changed (see (3), step 4);
- Round is 5 and the latest run is a fail (see (3), step 1). After round 5's re-run passes, the loop keeps running the next
  features as (1), step 8 says, because that uses no new round; it stops only when a sixth fix would be needed. This is how
  this routine applies FR137's limit of 5 rounds without the end condition. It is a routine choice, so the owner can see it;
- a fix milestone uses 8 build or review sessions without reaching DONE (see (4), step 5);
- a step fails to finish twice in a row (crash, no result or its time limit). The driver retries an unfinished step once and
  then stops. A step that fails to finish is a session that crashes, leaves no result file, or passes its time limit;
- a step would run on main, or with no branch checked out (see (1), step 1);
- the driver itself hits an unexpected error (alert: "unexpected problem in the driver itself"). The round log gets its end
  line only if the loop had already started; before that, the error is recorded in `outcome.json` and the alert only.

When the loop stops, the driver writes the line "Loop ended: <reason>, <date>" at the end of the last round log entry, and
sends the phone alert in plain words about what state things are in and what, if anything, is asked of the owner.

## Rules that apply throughout

- The owner's real server: never restart it. The loop never restarts it. The loop sends it GET requests only, and the
  runner's busy check is the only contact. A run during which it became busy says so in its report.
- The test server: loopback only, on port 7799. It is started, stopped and restarted without asking.
- Sessions never push. They never commit on, merge into or switch to main (or master). They never run `git stash` and
  never discard uncommitted work in the shared tree.
- Diagnose and plan-fix sessions commit only on the branch that is checked out now.
- Build and review sessions may create and switch to the milestone's own work branch, as the implement skill directs
  (`git checkout -b m<n>-<slug>`), and commit only on that branch.
- Sessions run with permission prompts off: `--permission-mode bypassPermissions` and `--permission-prompts none`. Anything
  that would still prompt is denied. The deny rules are `SESSION_DENY_RULES` in `server/scripts/e2e-driver-sessions.ts`. They
  are passed both as `--disallowedTools` and inside `--settings`. The deny rules narrow mistakes; they are not a sandbox, so
  the prompt rules above matter too.
- Sessions never restart the owner's real server, and send `127.0.0.1:7789` GET requests only.
- Sessions ask no one. A session that cannot go on says so in its final message and stops.
- Focused tests only for each fix milestone. The full server suite runs only in foreground groups of files,
  never in the background.
- A test edit that keeps the test's assertions unchanged goes ahead. A fix that needs an existing test's
  assertions changed stops the loop.
- The loop does not ask the owner before a fix or a live run (FR137 as amended, FR141). It tells the owner afterwards in the
  round log. It sends the phone alert only at a stop or at the end.
- The loop never runs `git stash`, and never discards uncommitted work in the shared tree.

## Dry run

A dry run uses a stubbed model, not the real one, against the test server. It sends nothing to the owner's real
server, so it passes no `--real-url`.

- Its run folders go under `.harness/evidence/e2e/dry-run/<run id>/` (pass that folder with `--out-dir`).
- Its round log is `.harness/evidence/e2e/dry-run/round-log.md`. It never writes to
  `.harness/evidence/e2e/round-log.md`, so it never mixes with the real loop's log.
- Otherwise it follows this routine as written.
- Command: `cd server && bun run scripts/e2e-dry-run.ts` (`--out-dir <dir>` overrides the output folder). It starts
  a stubbed model and a test server on free loopback ports with temp homes, runs the first test feature through
  the runner (`--features ... --name ...`) to a pass and the second to a planted fail (the stub gives no usable
  scenario proposal, so the server sets job 1 stuck), writes both entries to the round log, stops what it
  started, and exits 0 only for one pass then one fail.
- The round-log helper adds the later fields to an entry: `cd server && bun run scripts/e2e-round-log.ts set
  --log <path> --run <run id> [--diagnosis <path>] [--question <text>] [--answer <text>] [--question2 <text>]
  [--answer2 <text>] [--milestone <id>] [--agreement <text>] [--note <text>]`. Only the given fields change; an
  unknown run id is refused.
- Clean re-run check: `cd server && bun run scripts/e2e-dry-run.ts --clean-rerun` (output
  `.harness/evidence/e2e/dry-run-clean-rerun/`). It runs the first feature, stops the test server, runs
  move-aside for its project, starts the test server, and runs the same feature again. It exits 0 only when both
  pass, the second makes its project without a 409, and the moved-aside folder is kept (listed in
  `moved-aside.md`).

## Practice run

The practice run exercises the driver through four scenarios. It is run from `server/`:
`cd server && bun run scripts/e2e-driver-practice.ts`. Its output goes to `.harness/evidence/e2e/practice/`, one folder
per scenario:

1. full: a fail, a diagnosis that proposes a fix, the fix's build and review, the restart, and the re-run through to the
   end condition.
2. no-fix: a fail whose diagnosis proposes no fix, so the loop stops.
3. failed-twice: a step that fails to finish twice in a row, so the loop stops.
4. stop-command: the stop command is given during a run, so the loop ends with "stop requested".

## Round log format

File: `.harness/evidence/e2e/round-log.md`. The driver creates it with the header below on the first run. One entry per
run, in the order the runs happened. A field not known yet is written as `-` and is filled in when it becomes known.

Header (written once):

```
# Round log: automatic end-to-end fix loop (FR137, FR138)

One entry per run. Written by the driver. Dry-run entries live in .harness/evidence/e2e/dry-run/round-log.md.
```

Entry (one per run):

```
## Run <n>
- Round: <fixes built so far before this run; 0 for the first runs>        (written after the run)
- Feature: <name from test-features.json>                                    (written after the run)
- Run id: <run id>                                                           (written after the run)
- Run folder: .harness/evidence/e2e/<run id>/                                (written after the run)
- Code commit: <git rev-parse HEAD before the run>                           (written after the run)
- Result: pass | fail                                                        (written after the run)
- Runner's reason: <the runner's one-line reason>                            (written after the run)
- Diagnosis: .harness/evidence/e2e/<run id>/diagnosis.md                     (fail only; written when the diagnosis finishes)
- Question to owner (word for word): <question>                              (written when asked; at a stop or the end)
- Owner's answer (word for word): <answer>                                   (written when given)
- Question 2 to owner (word for word): <question>                            (written when asked; step (2).6)
- Owner's answer 2 (word for word): <answer>                                 (written when given)
- Fix milestone: <milestone id>                                              (written when the fix is planned)
- Date: <UTC date and time of the run>                                       (written after the run)
- Loop ended (last entry only): <reason, date>                               (written when the loop stops)
```

The driver also appends one line to the run's entry after each step attempt, `- Step: <step> attempt <n>: finished | not finished: <reason>` (server/scripts/e2e-round-log.ts, appendStepNote). It is a note, not one of the entry's fields.

Lines added to a fail's entry when a fix is taken under the standing OK (written by the plan-fix session with the helper,
right after Fix milestone):

```
- Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")   (written when the fix is taken)
- Note to owner (word for word): <note>                                                  (written when the fix is planned)
```

Who writes what, and when: the driver writes the run's fields and the step lines (after each step attempt), the diagnosis
path after the diagnosis finishes, the Fix milestone when the plan is read, and the loop-end line when the loop stops. The
plan-fix session writes the agreement and the note, with the helper, while it plans the fix. The question and answer
fields are written only when the owner is asked and answers, word for word. The driver puts its question in the phone alert
at a stop or the end, and records that question in the log.
