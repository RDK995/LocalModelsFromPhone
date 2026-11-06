# Automatic end-to-end fix loop: routine

Who reads this: a coordinating Claude session that runs the loop (FR137). This is not written for the owner.
When this routine says "ask the owner", the session asks in plain words.

Requirements behind it: `.harness/requirements.md` FR134–FR138, AC105, AC132–AC135.

## Fixed facts

1. Repo root: `/Users/ryankenny/Projects/CodingHarnessv2`. Commands run from `server/` unless a path is given.
2. Test features: `.harness/e2e/test-features.json`. It holds three features, taken in turn in file order:
   `e2e-front-end-screen`, `e2e-word-count`, `e2e-list-screen`. The owner may edit this file. Read it at the
   start of each run. The loop never edits it.
3. Test server (FR134): a second copy of the server on `127.0.0.1` port 7799 (loopback only), home
   `~/.phone-models-test`, token file `~/.phone-models-test/token`. Control it with
   `bun run scripts/test-server.ts <start|stop|restart|status>` from `server/` (options are in the header of
   `server/scripts/test-server.ts`). The loop may start, stop and restart it without asking. Never stop or
   restart it while a runner process is still running.
4. Owner's real server: `com.harness.server` on `127.0.0.1` port 7789, token file `~/.phone-models/token`.
   The loop never restarts it, and sends it read-only (GET) requests only. The runner's busy check is the only
   contact (FR136). The owner's paused feature `a32f6a77` on it is left alone.
5. Runner (FR135, FR136): `bun run scripts/e2e-runner.ts` from `server/`. Exit status 0 means pass, 1 means fail.
   Its run folder is `.harness/evidence/e2e/<run id>/`.
6. Round log: `.harness/evidence/e2e/round-log.md` (one file; format at the end of this routine).
7. Tokens are never copied into any file, brief or message.
8. How to ask the owner: `/Users/ryankenny/.claude/CLAUDE.md`, section "Ask questions like I'm 10". Follow it for
   every question to the owner. Explain the situation in plain words first, then give each choice with what will
   actually happen. Keep file names, identifiers and acronyms out of the question; put them in the round log.

## Counters kept during the loop

- **Round**: the number of fixes built into the code so far. Starts at 0. Never more than 5.
- **Streak**: the number of passes in a row on the same code commit. Starts at 0. Features are taken in turn in
  file order, and the turn wraps round: after the last feature in the file comes the first. A fail resets the
  streak to 0. A new code commit (see (5)) resets it to 0.
- **Next feature**: the very first run of the loop starts with the first feature in the file. After a pass, the
  next feature in turn. After a fail, the feature that failed is run again only once a fix has been built and the
  test server restarted on the new code (see (5)); then the loop carries on in turn from it. A repeat run for a
  stall in a busy-real-server run (see (2), step 6) runs the same feature again.

The end condition is met when the streak equals the number of features in the file (three).

## (1) Run one test feature

1. Write down the code commit: `git rev-parse HEAD` in the repo root. Note the time in UTC.
2. Check the test server with `bun run scripts/test-server.ts status`. If it is not running, run `start`.
   Both must exit 0.
3. Take the name of the next feature from the file (see Counters).
4. Start the runner as a detached process, writing its own log. Run from `server/`:

   ```
   mkdir -p /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout
   nohup bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name <feature name> --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/<feature name>-<UTC time>.txt 2>&1 &
   ```

   Write down the process id. Do not put a token on the command line or in any file.
5. Wait with the Monitor tool, using an until-loop that ends when that process id has exited. A real-model run
   can take an hour or more, longer than the shell's 10-minute limit. Do not sleep-and-poll in the foreground,
   and do not start a second run while this one is going.
6. Read the exit status and the one-line result the runner printed (in the stdout file). Exit 0 is a pass,
   exit 1 is a fail. The run id is the name of the run folder created under `.harness/evidence/e2e/` after
   step 4. The report in that folder also names it.
7. Write the result fields into the round log now (see the round log format): round, feature, run id, run
   folder, code commit, result, the runner's one-line reason, and the date.
8. On a pass: add 1 to the streak. If the streak equals the number of features, go to **End condition**.
   Otherwise run the next feature: go back to step 1.
9. On a fail: reset the streak to 0 and go to **(2)**. A failed run is never run again as it is. Only a
   fix (4) or a stop changes what happens next.
10. If the report says the owner's real server became busy during the run, pass that to the diagnosing agent
    in step (2). A stall in such a run is not an app failure.

## (2) Diagnose the fail

1. Dispatch a fresh agent. It must be an agent that did not build or run the code. A worker cannot dispatch
   agents, so the coordinating session does it.
2. Give it only these inputs:
   a. The run folder `.harness/evidence/e2e/<run id>/`: report.md, feature.json, jobs/, requests.jsonl,
      git-log.txt, runner.log and real-server.jsonl.
   b. The relevant code, as paths the session names in the brief. It may read only those paths.
   It is not given the round log, earlier diagnoses, the owner's chat or this routine.
3. The brief says: if the report says the real server became busy, a stall in that run is not an app failure.
4. The agent writes `.harness/evidence/e2e/<run id>/diagnosis.md` with exactly these three headed parts:
   - `## Where it went wrong`
   - `## Why`
   - `## Proposed fix`

   Use plain words. If the cause is the model's answer rather than the code, say so in the Why part. The
   proposed fix may then be a prompt or rule change.
5. Write the diagnosis path into the round log entry: `.harness/evidence/e2e/<run id>/diagnosis.md`.
6. If the diagnosis says the failure is a stall during a run in which the real server was busy, it is not an
   app failure. Do not ask for a fix. Tell the owner in plain words that the real server was busy and slowed the
   run. Ask whether to run the same feature again, or stop the loop, and write that question and the answer into
   the round log. A repeat run uses no round. A stop goes to **Stop**. This stall rule is how this routine applies
   the requirement that the diagnosis treats a stall then as not an app failure (FR136). It is a routine choice,
   so the owner can see it.
7. Otherwise go to **(3)**.

## (3) Ask the owner

1. If Round is 5, do not offer a fix. Tell the owner in plain words that the loop has stopped at the limit of
   5 rounds, give the diagnosis in plain words, and say the owner decides what next. Then go to **Stop**.
2. Otherwise bring the owner the failure and the proposed fix, in plain words, following the owner's way of
   being asked (see Fixed facts, item 8). Give exactly these three choices:
   - **Yes, do this fix**: I write it into the requirements, plan it, build it and run the tests again.
     Nothing is built until you say yes.
   - **A different fix**: you tell me which. I put it back to you in plain words and ask again with the
     same three choices.
   - **Stop the loop**: nothing more is built. The results so far are kept, and you decide the next step.
3. Write the question word for word into the round log entry when it is asked.
4. Write the owner's answer word for word into the same entry.
5. On **Yes, do this fix**: go to **(4)**.
   On **A different fix**: write the owner's fix back in plain words and ask again. Record the second question
   and answer on the same entry as "Question 2" and "Answer 2".
   On **Stop the loop**, or a no with no fix given: go to **Stop**.

Worked example of a failure question in the owner's style (for tone only; each real question explains what
happened in that run):

> The test got stuck partway. The app asked the model for the screen's checks three times, and each answer
> left out the submit button, so the run was stopped. The plan is to tell the model to list every part the
> request names, and to check its answer for those parts before using it. Which do you want? Yes, do this fix.
> A different fix, and you tell me which. Or stop the loop, and nothing more gets built.

## (4) Build the agreed fix

1. Write the fix into `.harness/requirements.md` as a dated amendment. Use the next free FR and AC numbers, or
   amend an existing item the way earlier amendments in that file do. State the fix in plain words. Quote the
   owner's words of yes as its agreement, for example `Owner, <date>: "Yes, do this fix"`. There is no separate
   requirements round.
2. Plan the fix as one milestone. Its id is the next free suffix after the last planned M63 milestone and before
   M64 (for example M63zn). Never renumber
   an existing milestone. Add it to `.harness/milestones.md` and `.harness/state.json` the same way the existing
   M63 milestones are recorded.
3. Build and review it through the harness implement skill, as for any milestone. Follow red, green, refactor
   from the engineering practices.
4. Run focused tests only for the fix milestone. Do not run the full server suite per round. If the milestone's
   batch-end check needs it, run it in foreground groups of files, never in the background.
5. Do not edit an existing test without the owner's OK. If a fix needs one, ask the owner first, as in (3).
6. Write the fix's milestone id into the round log entry. Once the fix is built and reviewed, add 1 to Round.
   Then go to **(5)**.

## (5) Restart the test server on the new code and go back to (1)

1. Confirm no runner process is still running.
2. From `server/`, run `bun run scripts/test-server.ts restart`, then `status`. Both must exit 0. The test server
   needs no owner's OK for this restart.
3. Reset the streak to 0. The next feature is the one that failed: run it again (this is the re-run in FR137).
   Then carry on in turn from it, wrapping round the file. Go back to **(1)**.

## End condition

The loop has reached its goal when all three features pass one after another on the same code commit (streak
equal to three). Then:

1. Tell the owner in plain words that the three features passed one after another on that commit, with the
   commit and the run ids.
2. Ask the owner, in plain words, for the OK to restart the owner's real server for the final phone run
   (AC105, milestone M64). Give two choices: Yes, restart it for the phone run; No, not yet.
3. Write the question and answer into the round log.
4. The final phone run is the owner's, on the phone. The loop never restarts the real server itself; only the
   owner's yes lets that restart happen.

## Stop

The loop stops when any of these holds:

- the owner chooses Stop the loop, or says no and gives no fix;
- Round is 5 and the latest run is a fail (see (3), step 1). After round 5's re-run passes, the loop keeps
  running the next features as step (1).8 says, because that uses no new round; it stops only when a sixth fix
  would be needed. This is how this routine applies FR137's limit of 5 rounds without the end condition. It is a
  routine choice, so the owner can see it;
- the end condition is met (then follow End condition).

When the loop stops, write a line "Loop ended: <reason>, <date>" at the end of the last round log entry, and tell
the owner in plain words what state things are in.

## Rules that apply throughout

- The owner's real server: never restart it. The loop never restarts it. The loop sends it GET requests only,
  and the runner's busy check is the only contact. A run during which it became busy says so in its report.
- The test server: loopback only, on port 7799. It is started, stopped and restarted without asking.
- Focused tests only for each fix milestone. The full server suite runs only in foreground groups of files,
  never in the background.
- No existing test is edited without the owner's OK.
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
  [--answer2 <text>] [--milestone <id>]`. Only the given fields change; an unknown run id is refused.

## Round log format

File: `.harness/evidence/e2e/round-log.md`. The coordinating session creates it with the header below on the
first run. One entry per run, in the order the runs happened. A field not known yet is written as `-` and is
filled in when it becomes known.

Header (written once):

```
# Round log: automatic end-to-end fix loop (FR137, FR138)

One entry per run. Written by the coordinating session. Dry-run entries live in .harness/evidence/e2e/dry-run/round-log.md.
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
- Diagnosis: .harness/evidence/e2e/<run id>/diagnosis.md                     (fail only; written when the diagnosing agent returns)
- Question to owner (word for word): <question>                              (written when asked)
- Owner's answer (word for word): <answer>                                   (written when given)
- Question 2 to owner (word for word): <question>                            (written when asked; step (2).6)
- Owner's answer 2 (word for word): <answer>                                 (written when given)
- Fix milestone: <milestone id>                                              (written when the fix is planned)
- Date: <UTC date and time of the run>                                       (written after the run)
- Loop ended (last entry only): <reason, date>                               (written when the loop stops)
```

Who writes what, and when: the coordinating session writes every field. The result fields come right after the
run exits. The diagnosis path comes after the diagnosing agent returns. The question comes when it is asked, and
the owner's answer comes when it is given, both word for word. The fix milestone comes when the fix is planned.
