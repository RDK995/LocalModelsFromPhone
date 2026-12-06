# Known-good replies: e2e-list-screen (FR244 (1), AC243)

Commit: written for and replayed on commit `24ff7359` (M63zzzzzzf, `git rev-parse --short HEAD` at writing). No server,
script or kit change was made for these replies.

Feature: `e2e-list-screen` from `.harness/e2e/test-features.json` ("A list screen where items can be added and removed",
language typescript; the runner answers every question with "Keep it simple").

Each reply file holds the model's `message.content` verbatim. They are what a good model would answer: one job, one task,
React on the screen kit. The server lays the screen kit (React, react-dom, happy-dom, `@testing-library/react`, the
happy-dom test preload, `src/App.tsx` placeholder + `src/App.test.tsx`) onto the project before job 1; the replies then
turn `App` in `src/App.tsx` into the list screen:

- a text field labelled "New item" (`id="new-item"`) and an "Add" submit button in a form; the typed item is trimmed and a
  blank item is not added; the field is cleared after adding;
- the items as `li` elements, each with its text in a `span` and a "Remove" button (`type="button"`) that takes only that
  item out;
- "No items yet" when the list is empty; the list only lasts while the screen is open (the one feature question's
  suggested answer).

The red step replaces the kit's placeholder test in `src/App.test.tsx` with 5 unit tests (`bun:test` +
`@testing-library/react` `render` / `fireEvent` under the happy-dom preload); they typecheck and lint clean and fail on the
placeholder `App`. The green step writes `src/App.tsx`. The two feature checks use check-menu steps only (open the
component, type, click a button by its text, element text / page text), so no step definition is written.

## How to run the replay

From `server/`:

```
bun scripts/e2e-replay.ts --feature e2e-list-screen
```

It starts its own test server (free loopback port, never 7789 or 7799) in a temp home on the scripted model, drives the
feature through the e2e runner and writes `replay.json`, `replay.md`, `model-requests.jsonl` and `model-messages.jsonl`
under `.harness/evidence/e2e/replay-<run id>/`. Exit 0 and `PASS e2e-list-screen: ...` only when the feature ends done with
no refusal and no scripted-model failure.

Passing run: `replay-2026-11-16T19-16-53-169Z-f7r1e3`, exit 0, final line
`PASS e2e-list-screen: the feature reached done with no refusal and no scripted-model failure`, `durationMs` 10081,
refusals 0 (`[]`), model failures 0 (`[]`), 0 replies unused (every `remaining` count is 0). It passed on the first replay.

Screen kit and framework question (from that run's `feature.json`):

- the feature's events start with `{"at":"2026-11-16T19:16:55.084Z","kind":"screen_kit_set","detail":"The screen kit was set
  up on the feature's branch before the first job.","commit":"9567d25b..."}` (files `bun.lock`, `bunfig.toml`,
  `package.json`, `src/App.test.tsx`, `src/App.tsx`, `test/happydom.ts`, `tsconfig.json`); job 1 was created after it, at
  `2026-11-16T19:16:55.144Z`;
- `questions` holds only the one question these replies ask ("Should the list still be there after the page is
  reloaded?"), in one `question_rounds` round: no framework question was asked.

Job checks in that run: red `bunx biome lint src/App.test.tsx` 0, `bunx tsc --noEmit` 0, `bun test src/App.test.tsx` 1
(red); green lint 0, typecheck 0, unit 0, scenarios (both checks) 0, file guard 0, final `bun test` 0, final scenarios 0.

## Steps

`keys` is `Object.keys(format.properties).join(",")` of the request; `text` is a substring of the request's messages. The
file names and step list match the `e2e-word-count` set.

| Step | Request it answers (keys / text marker) | Reply files |
| --- | --- | --- |
| feature questions | `enough,questions` | `01-feature-questions-1.json` (one question: keep the list after a reload?), `02-feature-questions-2.json` (enough) |
| feature plan | `too_big,title,jobs,reason,suggested_split` | `03-feature-plan.json` (one job) |
| feature checks | `feature,scenarios` | `04-feature-checks.json` (2 checks for job 1: add an item, remove an item; check-menu steps only) |
| feature checks rewrite | `feature,scenarios` + "The last answer was turned down" | not asked: the first checks are accepted |
| feature re-plan | `jobs` | not asked: no job is stuck, so the feature is never re-planned |
| job request rewrite | `request` | `05-job-request-rewrite.json` |
| job questions | `questions` | `06-job-questions.json` (no questions) |
| scenario proposal | `feature,scenarios,not_checked` | `07-scenario-proposal.json` (the same 2 checks) |
| scenario review | `verdict,reasons` + "You review a proposed set of behaviour scenarios" | `08-scenario-review.json` (pass) |
| step definitions | `files,replace_library_step` | not asked: every step is a check-menu step, so no new step needs a definition |
| step definition review | `verdict,reasons` + "You review the step definitions" | not asked: no step definitions are written |
| job plan | `tasks` + "You split a coding job into tasks" | `09-job-plan.json` (one task: `src/App.tsx`, test file `src/App.test.tsx`) |
| task split | `tasks` + "Split it into 2 or more smaller tasks" | not asked: the task never keeps failing |
| worker turns | `action,path,start_line,end_line,query,search,replace,content,check,command,summary,registry,package,version,reason` | `10-worker-turn-1-red-test.json` (red: `src/App.test.tsx`), `11-worker-turn-2-red-finish.json`, `12-worker-turn-3-green-code.json` (green: `src/App.tsx`), `13-worker-turn-4-green-finish.json`, `14-worker-turn-5-refactor-finish.json` (refactor: nothing to tidy) |
| task question | `question,options` | not asked: the task never fails |
| locked test dispute review | `verdict,reason` + "You judge one locked unit test" | not asked: green passes on the first attempt |
| off-limits review decision | `verdict,reason` + "You decide for one coding task whether a file the task may not change" | not asked: no check stays blocked on an off-limits file |

No framework question step exists for this feature: a screen feature gets the screen kit without one (FR242 (2), (3)).
