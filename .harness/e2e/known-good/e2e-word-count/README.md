# Known-good replies: e2e-word-count (FR244 (1), AC243)

Commits:

- Written for commit `349adc5d` (M63zzzzzze T2): the HEAD these replies were written and first replayed against, plus the
  T3 additive changes to `server/scripts/e2e-scripted-model.ts` (messages log, failure callback) and
  `server/scripts/e2e-replay.ts` (stop at the first scripted-model failure, `model-messages.jsonl`).
- Final passing replay ran on commit `62abb120` (M63zzzzzzda DONE: the off-limits gate fix, see below), with the same
  T3 script changes uncommitted on top. The reply files were not changed between the two commits.

Feature: `e2e-word-count` from `.harness/e2e/test-features.json` ("A small word-count tool with no screen: it counts the
words in a text given to it, with tests"; the runner answers every question with "Keep it simple").

Each reply file holds the model's `message.content` verbatim. They are what a good model would answer: one job that adds
`src/wordCount.ts` (`countWords(text: string): number`, a word is any run of non-white-space characters, blank text is 0)
with its unit tests in `src/wordCount.test.ts`, written red first, then green, then no tidy-up needed.

## How to run the replay

From `server/`:

```
bun scripts/e2e-replay.ts --feature e2e-word-count
```

It starts its own test server (free loopback port, never 7789 or 7799) in a temp home on the scripted model, drives the
feature through the e2e runner and writes `replay.json`, `replay.md`, `model-requests.jsonl` and `model-messages.jsonl`
under `.harness/evidence/e2e/replay-<run id>/`. Exit 0 and `PASS e2e-word-count: ...` only when the feature ends done with no
refusal, no scripted-model failure.

Fixed path issue (history): on macOS the temp home sits under `/tmp`, which is a link to `/private/tmp`. Bun's red-check
output names the test file by its resolved `/private/tmp/...` path. At `349adc5d`, `normalisePath` in
`server/src/jobs/offLimits.ts` stripped only the literal worktree path, so the off-limits gate (`off_limits_block`) took the
task's own `src/wordCount.test.ts` for a file outside the task and the replay exited 1 (run
`replay-2026-11-16T18-24-54-321Z-iyl7wq`); the same replies passed with `TMPDIR=/private/tmp`. M63zzzzzzda (`13556c49`)
made the gate strip the link-resolved path too. On `62abb120` the default command passes with no `TMPDIR` override:
run `replay-2026-11-16T18-48-33-477Z-stqo1x`, exit 0, `durationMs` 7465, no refusals, no model failures, 0 replies unused.

## Steps

`keys` is `Object.keys(format.properties).join(",")` of the request; `text` is a substring of the request's messages.

| Step | Request it answers (keys / text marker) | Reply files |
| --- | --- | --- |
| feature questions | `enough,questions` | `01-feature-questions-1.json` (one question: what counts as a word), `02-feature-questions-2.json` (enough) |
| feature plan | `too_big,title,jobs,reason,suggested_split` | `03-feature-plan.json` (one job) |
| feature checks | `feature,scenarios` | `04-feature-checks.json` (2 checks for job 1, check-menu steps only) |
| feature checks rewrite | `feature,scenarios` + "The last answer was turned down" | not asked: the first checks are accepted |
| feature re-plan | `jobs` | not asked: no job is stuck, so the feature is never re-planned |
| job request rewrite | `request` | `05-job-request-rewrite.json` |
| job questions | `questions` | `06-job-questions.json` (no questions) |
| scenario proposal | `feature,scenarios,not_checked` | `07-scenario-proposal.json` |
| scenario review | `verdict,reasons` + "You review a proposed set of behaviour scenarios" | `08-scenario-review.json` (pass) |
| step definitions | `files,replace_library_step` | not asked: every step is a check-menu step, so no new step needs a definition |
| step definition review | `verdict,reasons` + "You review the step definitions" | not asked: no step definitions are written |
| job plan | `tasks` + "You split a coding job into tasks" | `09-job-plan.json` (one task) |
| task split | `tasks` + "Split it into 2 or more smaller tasks" | not asked: the task never keeps failing |
| worker turns | `action,path,start_line,end_line,query,search,replace,content,check,command,summary,registry,package,version,reason` | `10-worker-turn-1-red-test.json` (red: the test file), `11-worker-turn-2-red-finish.json`, `12-worker-turn-3-green-code.json` (green: the code), `13-worker-turn-4-green-finish.json`, `14-worker-turn-5-refactor-finish.json` (refactor: nothing to tidy) |
| task question | `question,options` | not asked: the task never fails |
| locked test dispute review | `verdict,reason` + "You judge one locked unit test" | not asked: green passes on the first attempt |
| off-limits review decision | `verdict,reason` + "You decide for one coding task whether a file the task may not change" | not asked: no check stays blocked on an off-limits file |

There is no separate code-review verdict step: the job's review is the scenario review above, and the green code is judged by
the server's own checks (lint, typecheck, unit tests, scenarios).
