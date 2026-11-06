# M63zl review, cycle 1 (scope FULL)

Diff: `git diff 1ff490f6d11e919b07f4df1ce85b8e8ba3aa542f 7ec0a1701f9ddd0ed98b91a995feac873e7fcc66` (branch m63zl-loop-routine-dry-run).
Validation output from this review: `.harness/evidence/M63zl-review.log`.

## Independent validation run by the reviewer

- Focused: `bun test scripts/e2e-runner-features.test.ts scripts/e2e-round-log.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-runner.test.ts` gave 21 pass, 0 fail, exit 0. `bun run typecheck` exit 0.
- Dry run entry point: `bun run scripts/e2e-dry-run.ts --out-dir <scratchpad>` exit 0 ("one pass, then one planted fail"). I used a scratch out-dir, so the committed `.harness/evidence/e2e/dry-run/` was not touched (`git status` clean there).
- AC4 coverage: the union of group-0..15.txt is 260 unique files, with no duplicates. It matches every `*.test.*|*.spec.*|*_test.*|*_spec.*` file under server/ (excluding node_modules) exactly (LC_ALL=C diff identical). Every group log ends `0 fail` and the per-group passes add up to 2203. Nothing under `server/` or `.harness/e2e/` changed between the suite's commit 08ae65a8 and HEAD. A spot rerun of group-11a gave 46 pass, 0 fail.
- Nothing was built after the diagnosis: `git diff a7eecd40 7ec0a170 -- . ':!.harness'` is empty.
- I did not rerun the full suite, as the brief instructed.

## Acceptance criteria

Acceptance Criterion:
M63zl-AC1: One test features file the owner can edit holds the three features (a), (b) and (c), each with its language (TypeScript), fixed request and fixed answers as FR138 states them, and tests show the runner takes a feature from it by name.

Implementation Evidence:
.harness/e2e/test-features.json (e2e-front-end-screen with the verbatim FR138 request, e2e-word-count, e2e-list-screen; all typescript; answer "Keep it simple"). server/scripts/e2e-runner.ts `featureFromFile` and the `--features/--name` CLI.

Test Evidence:
server/scripts/e2e-runner-features.test.ts:39 (file contents) and :59 (lookup by name, unknown name). The CLI wiring is proven end to end by server/scripts/e2e-dry-run.test.ts:51, which drives `--features ... --name ...` and checks that each report names its feature. The CLI tests at :72 and :79 are weak (see F5).

Result:
PASS

Acceptance Criterion:
M63zl-AC2: The written routine names steps (1)-(5), the diagnosing agent's inputs, the plain-words question with its choices, the amendment path, the 5-round limit, the round log and what it records, features taken in turn, the end condition, the read-only rule for the real server, and the final phone run with the owner's OK.

Implementation Evidence:
.harness/e2e/routine.md: steps at :43/:72/:98/:124/:142; diagnosing agent :74-80; question and choices :98-114; amendment :126-129; 5 rounds :32, :100, :168; round log :202-239; in turn :11, :33-39; end condition :41, :150-161; real server :19-21, :176-177; phone run :155-161.

Test Evidence:
Document criterion, checked by reading. The round-log labels are tied to the helper by server/scripts/e2e-round-log.test.ts:61 and e2e-dry-run.test.ts:16.

Result:
PASS. Every item is named. The 5-round stop rule contradicts itself, though; see F1.

Acceptance Criterion:
M63zl-AC3: A dry run following the routine, against the test server with a stubbed model, records one pass and one fail in the round log. The fail produces a diagnosis file written by a fresh agent from that run's evidence, and the loop stops for the owner with its plain-words question recorded and nothing built.

Implementation Evidence:
server/scripts/e2e-dry-run.ts, server/scripts/e2e-stub-model.ts and server/scripts/e2e-round-log.ts. The committed evidence is in .harness/evidence/e2e/dry-run/: round-log.md has Run 1 pass and Run 2 fail. The fail run's folder 2026-11-06T12-43-11-873Z-cyc9ta/diagnosis.md has its "Inputs read" limited to that run folder plus the code. The question is recorded word for word, with answer and fix milestone left as "-", and nothing was built after a7eecd40.

Test Evidence:
server/scripts/e2e-dry-run.test.ts:51 (one pass then one fail, two folders, a two-entry log, no real-server.jsonl, no retry/skip/stop routes) and server/scripts/e2e-round-log.test.ts (helper). I reran both, and reran the entry point to a scratch folder: exit 0.

Result:
PASS

Acceptance Criterion:
M63zl-AC4: End of batch: `bun run typecheck` and the full server `bun test` suite (in foreground groups) pass, with counts recorded.

Implementation Evidence:
.harness/evidence/M63zl-T7-typecheck.log, M63zl-T7-group-0..15.log, M63zl-T7-summary.log (260 files, 2203 pass, 0 fail), and the group lists in M63zl-T7-groups/.

Test Evidence:
I checked independently that the group union equals the 260 test files on disk, that every log ends `0 fail` and the counts add up to 2203, and that the code did not change after the run. Typecheck rerun: exit 0. group-11a rerun: 46 pass, 0 fail. The logs have no EXIT line (already a recorded follow-up).

Result:
PASS

## Findings

### F1

Severity:
IMPORTANT

Problem:
The routine's 5-round stop rule contradicts itself. The Stop section says the loop stops when "Round is 5 and the latest run is not a pass that completes the streak". Read literally, that also covers a pass that does not yet complete the streak. Step (1).8 says that after any pass that does not complete the streak, the next feature runs. Step (3).1, which the Stop bullet itself points to, stops at Round 5 only on a fail. A session following the document literally after a pass at Round 5 has two opposite instructions. The routine also does not say that "carry on while passing after the 5th fix, stop at the next fail" is its own reading of FR137's "after 5 rounds without the end condition the loop stops". (Under FR137's literal wording the 5th re-run could never reach the end condition, because a new commit resets the streak.) By contrast, the stall rule at (2).6 is marked openly as a routine choice.

Evidence:
.harness/e2e/routine.md:168 against :65-66 ((1).8) and :100-101 ((3).1).

Why it matters:
The routine exists to be followed word for word by a session with no other context, and this rule decides when the loop stops for the owner. An ambiguity here means either an extra unapproved run, or an early stop that throws away the 5th fix's chance to reach the end condition. The M63zm live round and later rounds depend on this document.

Suggested correction:
Record-only edit to routine.md. Change the Stop bullet to "Round is 5 and the latest run is a fail (see (3), step 1)". Add one sentence near the Round counter saying this is how the routine applies FR137's 5-round limit: after the 5th fix the loop carries on while runs pass and stops at the next fail. Mark it as a routine choice, as (2).6 does. If the owner meant the stricter reading (stop right after the 5th re-run), conform (3).1 and (1).8 to that instead. Either way, one consistent rule.

### F2

Severity:
OPTIONAL

Problem:
The round-log format says "Question 2" is "written when asked; step (2).6". But step (3).5 is the one that uses Question 2 / Answer 2, for "A different fix". Step (2).6 records its question in the ordinary question fields.

Evidence:
.harness/e2e/routine.md:230 against :112-113.

Why it matters:
It is a small inconsistency in a document meant to be followed literally.

Suggested correction:
Change "step (2).6" to "step (3).5" at :230.

### F3

Severity:
OPTIONAL

Problem:
Step (2).4 requires the diagnosis to have "exactly these three headed parts": `## Where it went wrong`, `## Why`, `## Proposed fix`. The dry run's diagnosis instead uses `## What failed`, `## Where`, `## Why`, `## Proposed fix`, `## Confidence...` and `## Inputs read`. The content covers where, why and the fix, so AC3 is met, but the dry run did not follow the routine's format exactly.

Evidence:
.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/diagnosis.md against .harness/e2e/routine.md:82-85.

Why it matters:
Later rounds may compare or parse diagnoses. Either the brief should carry the exact headings, or the routine should allow extra sections. The "Inputs read" section is useful evidence of the fresh agent's limits.

Suggested correction:
Relax (2).4 to "at least these three headed parts (extra parts such as Inputs read are allowed)", or make the diagnosing brief state the exact headings.

### F4

Severity:
OPTIONAL

Problem:
Step (1).4 starts the runner with `nohup ... > file 2>&1 &` in one shell call, and step (1).6 then says "Read the exit status". A detached process's exit status cannot be read from a later shell call. Only the printed PASS/FAIL line survives.

Evidence:
.harness/e2e/routine.md:53 and :60.

Why it matters:
The M63zm live round follows this command as written. Pass/fail rests on the one-line result alone, and a crash that prints nothing would be ambiguous.

Suggested correction:
Wrap the command so the status is written to the stdout file, for example `nohup sh -c 'bun run scripts/e2e-runner.ts ...; echo "EXIT=$?"' > <file> 2>&1 &`. Then (1).6 can read `EXIT=` from it.

### F5

Severity:
OPTIONAL

Problem:
The CLI tests cannot tell a successful lookup from a failed one. The CLI sets the printed name from `--name` before the lookup, so "FAIL e2e-word-count" is printed whether or not the feature was found. Neither test asserts the reason.

Evidence:
server/scripts/e2e-runner-features.test.ts:72-83, and server/scripts/e2e-runner.ts at the `if (featureName) name = featureName;` line in the CLI.

Why it matters:
These are the only CLI-level tests of `--features/--name` apart from the slower dry run.

Suggested correction:
New-test-only change (the tests are new in this milestone): assert that the :79 output contains `no feature named "nope"`, and that the :72 output does not contain `no feature named`.
