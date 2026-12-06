# Known-good replies: e2e-front-end-screen (FR244 (1), AC243)

Commit: written for and replayed on commit `24ff7359` (M63zzzzzzf baseline). No server, script or kit change was needed.

Feature: `e2e-front-end-screen` from `.harness/e2e/test-features.json` ("Front end screen with a header a text input field
and a submit button"; its runner answer is "Keep it simple", and in the passing run the one question was answered with
its suggested option). It is a
screen feature, so the server lays the screen kit (`kits/typescript-screen/`, React) onto the project before job 1 and asks
no framework question (FR242 (2),(3)).

Each reply file holds the model's `message.content` verbatim. They are what a good model would answer: one job, one task,
React on the kit. The task turns the kit's placeholder `src/App.tsx` into the screen: a `<header>` with the title
"Front end screen" and a `<form>` (submitting it does not reload the page) holding a text input inside the label
"Your text" (a controlled field that keeps what is typed) and a `<button type="submit">` "Submit". Its unit tests replace
the kit's placeholder `src/App.test.tsx` (`bun:test` + `@testing-library/react` under the kit's happy-dom preload, with
`afterEach(cleanup)`), written red first, then green, then no tidy-up needed. The two feature checks use only check-menu
steps (`I render the component in "src/App.tsx"` + page element checks; `I open the component in "src/App.tsx"`, type into
the field, check its value).

## How to run the replay

From `server/`:

```
bun scripts/e2e-replay.ts --feature e2e-front-end-screen
```

It starts its own test server (free loopback port, never 7789 or 7799) in a temp home on the scripted model, drives the
feature through the e2e runner and writes `replay.json`, `replay.md`, `model-requests.jsonl` and `model-messages.jsonl`
under `.harness/evidence/e2e/replay-<run id>/`. Exit 0 and `PASS e2e-front-end-screen: ...` only when the feature ends done
with no refusal and no scripted-model failure.

Passing run: `replay-2026-11-16T19-16-15-149Z-q9k7fz` on `24ff7359`, exit 0,
`PASS e2e-front-end-screen: the feature reached done with no refusal and no scripted-model failure`, `durationMs` 10480,
refusals 0, model failures 0, replies unused 0 (first replay of this set; no earlier failing run).

Screen kit and framework question, from that run:

- `feature.json` first event, before job 1 was created (`2026-11-16T19:16:17.555Z`):
  `{"at": "2026-11-16T19:16:17.494Z", "kind": "screen_kit_set", "detail": "The screen kit was set up on the feature's branch before the first job.", "commit": "7a99ab2c8581c7062a0f582b7e9aab0f1651756a", "files": ["bun.lock", "bunfig.toml", "package.json", "src/App.test.tsx", "src/App.tsx", "test/happydom.ts", "tsconfig.json"]}`;
  job 1's worktree event: `worktree_created ... at 7a99ab2c8581c7062a0f582b7e9aab0f1651756a` (job 1 starts on the kit commit).
- No framework question: the feature's only question is the one in `01-feature-questions-1.json` (what the submit button
  does); "framework" appears nowhere in `model-messages.jsonl` (0 matches), so no request asked or mentioned one.

## Steps

`keys` is `Object.keys(format.properties).join(",")` of the request; `text` is a substring of the request's messages.

| Step | Request it answers (keys / text marker) | Reply files |
| --- | --- | --- |
| feature questions | `enough,questions` | `01-feature-questions-1.json` (one question: what the submit button does; the suggested "nothing yet" is taken), `02-feature-questions-2.json` (enough) |
| feature plan | `too_big,title,jobs,reason,suggested_split` | `03-feature-plan.json` (one job) |
| feature checks | `feature,scenarios` | `04-feature-checks.json` (2 checks for job 1, check-menu steps only) |
| feature checks rewrite | `feature,scenarios` + "The last answer was turned down" | not asked: the first checks are accepted |
| feature re-plan | `jobs` | not asked: no job is stuck, so the feature is never re-planned |
| job request rewrite | `request` | `05-job-request-rewrite.json` |
| job questions | `questions` | `06-job-questions.json` (no questions) |
| scenario proposal | `feature,scenarios,not_checked` | `07-scenario-proposal.json` |
| scenario review | `verdict,reasons` + "You review a proposed set of behaviour scenarios" | `08-scenario-review.json` (pass) |
| step definitions | `files,replace_library_step` | not asked: every step is a check-menu step (render/open component, type, page element and field checks), so no new step needs a definition |
| step definition review | `verdict,reasons` + "You review the step definitions" | not asked: no step definitions are written |
| job plan | `tasks` + "You split a coding job into tasks" | `09-job-plan.json` (one task: `src/App.tsx`, test file `src/App.test.tsx`) |
| task split | `tasks` + "Split it into 2 or more smaller tasks" | not asked: the task never keeps failing |
| worker turns | `action,path,start_line,end_line,query,search,replace,content,check,command,summary,registry,package,version,reason` | `10-worker-turn-1-red-test.json` (red: the test file), `11-worker-turn-2-red-finish.json`, `12-worker-turn-3-green-code.json` (green: the component), `13-worker-turn-4-green-finish.json`, `14-worker-turn-5-refactor-finish.json` (refactor: nothing to tidy) |
| task question | `question,options` | not asked: the task never fails |
| locked test dispute review | `verdict,reason` + "You judge one locked unit test" | not asked: green passes on the first attempt |
| off-limits review decision | `verdict,reason` + "You decide for one coding task whether a file the task may not change" | not asked: no check stays blocked on an off-limits file |

There is no separate code-review verdict step: the job's review is the scenario review above, and the green code is judged by
the server's own checks (lint, typecheck, unit tests, scenarios; all exit 0 in the passing run).
