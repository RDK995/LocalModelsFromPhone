# Gate decision corpus (FR221, AC220)

One JSON file per gate decision from the saved e2e runs (`.harness/evidence/e2e/2026-*`), replayed by
`src/jobs/gateCorpus.test.ts` (`cd server && bun test src/jobs/gateCorpus.test.ts`): no model, network, worktree, or run of a replayed test.

## Case format (`cases/<id>.json`)

- `id`, `gate` (`"red"`, `"already-done"`, `"plan-accept"`, `"feature-plan"`, `"checks"`, `"checks-fixup"`, `"scenario-proposal"`, `"review-verdict"`), `kind` (`acceptance` | `rejection` | `repair` | `locking` | `set-up`, see "Locking cases" and "Set-up cases" below),
  `run_id`, `job_id`, `task` (0-based, like `task_stages`), `attempt`.
- `saved`: what the server decided in the run (verdict and reason, or the repair event).
- `replay`: the adapter in the test that replays it: `red_changed_files` (`checkRedStage`'s changed-files check, on a scratch git repo: `input.test_file`, `changed_besides_test`, `server_files`; outcome `other files counted` or `server files not counted`), `content` (red content check through `replayRedTests` / `redContentCheck`,
  outcome `accepted` | `accepted after repair` | `turned down` | `context incomplete`), `run_output` (`crashBeforeTests`,
  `brokenRunnerNameOnly`, `outsideEnoentReads` in `checkRedStage` order: `crash` | `broken runner name` | `outside read` | `valid red`),
  `set_up_after_reset` (`testSetupAfterReset`, see "Set-up cases" below).
- `input`: the gate input as saved in the run: `red_fixture` (an FR186 fixture id in `../red-tests/tests/`, referenced, never copied),
  or `fixture` (the same shape, rebuilt by the FR186 collector, for a run FR186 does not hold), or the red run output.
- `right_answer`: `outcomes` (the allowed replayed outcomes) and optional detail fields (`imports_added`, `paths_corrected`) that must match exactly.
- `label_source`: `labels_json` (the FR186 `../red-tests/labels.json` entry, with its diagnosis and why), `auto_label` (FR186 (2): accepted and the
  task later committed), or `diagnosis` + `quote` for a hand-labelled known slip (`slip` names it).

`context incomplete` (the verdict depends on files the saved run cannot show) is counted, never wrong, as in redReplay; each such case must be listed in `context-incomplete.json` (id and reason), so an unlisted one fails the test and a listed one that no longer replays `context incomplete` fails the guard.

## Locking cases (gate `red`, kind `locking`, `cases/red-lock-*.json`)

One per `red_passed` event. `replay` is `lock`: `lockRedTest` (`src/jobs/redLock.ts`, the call workTask makes when red holds) on
`input.protected_before` (the run's saved locks for other paths whose last red pass came earlier), `input.test_file` (from the event) and
`input.sha256` (the run's saved `protected_tests` entry for the test). Outcome `locked` when the test holds exactly one lock and every other lock
is kept; `right_answer.locked` (path and sha256) must match exactly. `label_source` is the run's `diagnosis` and a `quote` saying which test was
locked (the `LOCKS` table in `collect.ts`, checked against the diagnosis text). A pass whose diagnosis says nothing about it, or whose lock the
run no longer saves (the path was locked again later or dropped), is a line in `excluded.md`. Whether the test should have been accepted is the
acceptance case's question, not this one.

## Set-up cases (gate `red`, kind `set-up`)

The test set-up workTask writes back before the first prompt after a reset (a fresh retry or a split) or when the protected red test is
written back (FR206 (2), FR207 (1)). `replay` is `set_up_after_reset`: `testSetupAfterReset` (`src/jobs/domTestPreload.ts`, the decision
workTask acts on) on `input.red_fixture`'s test text with `input.language`, `input.red_test_restored` and `input.after_reset`. Outcome: what is
written, `dom preload`, `jest-dom types`, `jest-dom matchers` joined by ` + `, or `none`. It covers the decision only, not the package
re-installs (`restoreAllowedPackages`) or the files on disk. A saved reset whose diagnosis does not say what had to come back is a line in `excluded.md`.

## Already-done cases (gate `already-done`, `cases/already-done-*.json`)

`kind` is `ending` (the server ended the job as already done) or `not-ending` (the job did its work). `replay` is `already_done`:
`input.feature_fixture` (a path under `fixtures/`, here `already-done/7ffwv2-feature.json`, referenced, never copied) and `input.index` (the 1-based
job) are run through `alreadyDoneEvidence` (FR220); the replayed outcome is `already done` (evidence) or `not already done` (null), compared with
`right_answer.outcomes`. `label_source` is the run's `diagnosis` path and a short `quote`. Written by `collect-already-done.ts`, which also writes the
"Already-done decisions left out" part of `excluded.md` (runs with saved check runs whose diagnosis does not settle the decision, and the first-plan
base-check refusal, whose `baseGate` is not an exported pure function).

## Plan and split acceptance cases (gate `plan-accept`, kind `plan` or `split`, `cases/plan-accept-*.json`)

One per saved job-plan or task-split reply (FR179) whose right answer is settled. `replay` is `plan_accept`: `input.plan_reply_fixture` (an id in
`../plan-replies/replies/`, referenced, never copied) goes through `replayAll` of `src/jobs/planReplay.ts` (`contextFor` + `acceptPlanReply`, the call
FR179 replays); the replayed outcome is `accepted`, `rejected` or `context incomplete`, compared with `right_answer.outcomes`. `saved` is what the run's
server decided (`ok` or `invalid`), `attempt` the number in the fixture id. `label_source` is either `accepted_json` (the id is on
`../plan-replies/accepted.json`, FR179's own label, taken as it stands: right answer `accepted`) or the run's `diagnosis` path and a short `quote`
(only for a reply the diagnosis says was invalid or rejected). A reply on neither is a line in the "Plan and split acceptance decisions left out"
part of `excluded.md`. A reply that replays `context incomplete` follows the rule above (listed in `context-incomplete.json`, never wrong).
Written by `collect-plan.ts` (from `server/`: `bun fixtures/gate-corpus/collect-plan.ts`). To add a later run, add its FR179 fixtures (and, for a
reply off the accepted list, an entry in `PLAN_LABELS` with the diagnosis quote) and run it again; it rewrites only `cases/plan-accept-*.json`, the
`plan-accept-` entries of `context-incomplete.json` and its own part of `excluded.md`.
`collect-plan.ts` also enumerates every saved run's `jobs/*.json` plan and split calls: a call with an FR179 fixture is that fixture's case or excluded line, any other is its own
excluded line (a carried-over copy of an earlier run's decision, or an unlabelled new one), and it prints a reconciliation line and exits non-zero if a saved call is unaccounted for.

## Feature plan, checks and checks fix-up cases (gates `feature-plan`, `checks`, `checks-fixup`, `cases/feature-plan-*.json`, `cases/checks-*.json`, `cases/checks-fixup-*.json`)

Found in each saved run's `feature.json`: the plan's accepted job list (`job_list`, saved after the server accepted and trimmed the plan call's answer; the raw reply is not saved) and every `checks_proposals` entry (the checks call's answer with the server's verdict; entries with `fixup: true` are fix-up answers, later attempts of the checks call carry `asked_jobs`). The inputs are copied into the case (`input`), since no fixture holds them.

- `feature-plan` (`replay` `feature_plan`): `validateFeaturePlan` on `input.plan` (`too_big`, `title`, `jobs`) with `input.language`; outcome `accepted` or `rejected` (kind `acceptance` / `rejection`).
- `checks` and `checks-fixup` (`replay` `feature_checks`): `validateFeatureChecks` on `input.answer` and `input.jobs` with the check menu for `input.language` (`input.menu`), the step library `input.library` (taken as empty: the run does not save the project's library) and, for a later attempt or a fix-up, `input.asked_jobs` and `input.kept_names` (the names of the valid checks earlier answers kept, rebuilt with `keepValidChecks`). Outcome `accepted` or `rejected`. This is the pure decision applied to the answer as saved; the model call itself (and `runFeatureChecksFixUp`) is not replayed. Answers from before the check menu was switched on (9872f3f3, 2026-11-08 13:33) are left out: they were checked against the project's step library, which is not saved. `checkMenuProposal` is reached through `validateFeatureChecks` (the menu path); `validateFeatureReplan` / re-plan checks have no saved decision (no run has a re-plan).
- `label_source`: the run's `diagnosis` path and a short `quote` (the `PLAN` and `CHECKS` tables in `collect-feature.ts`, checked against the diagnosis text). Where the diagnosis says the plan or checks finished without fault, that is the label `accepted`; where it says the plan should have been turned down, or states the rule a turn-down applied, `rejected`. A decision the run's diagnosis does not settle is a line in the "Feature plan, checks and checks fix-up decisions left out" part of `excluded.md` (also: resumed runs carrying the same decision, and the plan's first-plan base-check refusal, which is not a pure function).
- Written by `collect-feature.ts` (from `server/`: `bun fixtures/gate-corpus/collect-feature.ts`); it rewrites only these cases and its own part of `excluded.md`, which stays last in the file. To add a later run, add an entry to `PLAN` / `CHECKS` with the diagnosis quote and run it again.

## Scenario proposal cases (gate `scenario-proposal`, `cases/scenario-proposal-*.json`)

One per saved scenario proposal call (`model_calls` step `proposal` in a run's `jobs/*.json`) whose right answer a diagnosis settles. `replay` is `scenario_proposal`:
`input.reply` (the model's reply as saved) gets the job's feature checks put in by code (`input.feature_checks`, `putInFeatureChecks`) and goes through `checkMenuProposal`
(the call workTask makes for a menu job, which reaches `checkProposal` of `src/jobs/scenarios.ts`) with the check menu for `input.language` and `input.library` (taken as empty:
the run does not save the project's library). Outcome `accepted` or `rejected` (kind `acceptance` / `rejection`); `saved` is what the server decided. Calls from before the check
menu was switched on (9872f3f3, 2026-11-08 13:33) are left out (the library they were checked against is not saved), as are all that no diagnosis settles.

## Review verdict cases (gate `review-verdict`, kind `set-aside` or `sent-back`, `cases/review-verdict-*.json`)

One per saved scenario review call (step `scenario_review`) whose handling a diagnosis settles. `replay` is `review_verdict`: `input.reply` (the reviewer's reply as saved) goes through
`checkVerdict` (`jobs.ts`), the reasons' scenario names are matched to the real ones (`matchReviewScenarioNames`, FR219 (1)) and the objections no rewrite can answer are set aside
(`unanswerableObjections`, FR217 (1)), against the proposal the reviewer read (`input.proposal_reply`, the last accepted proposal call's reply, checked as above). Outcome: `unusable verdict`,
`passed`, `all objections set aside` or `sent back` (`right_answer.sent_back` lists the scenarios left). The browser set-aside and the untestable removal are not replayed (no case has a reason marked untestable).
The labelled reviewer scenario names (smr8pj, kx2of4: the reviewer copied the shown `(new)` label into every reason's scenario name) are the cases whose `slip` field says so.
Written by `collect-scenarios.ts` (from `server/`: `bun fixtures/gate-corpus/collect-scenarios.ts`), which also writes the "Scenario proposal and review verdict decisions left out" part of
`excluded.md` (its last part; `collect-feature.ts` keeps it). To label more decisions add entries to `PROPOSALS` / `REVIEWS` with a diagnosis quote and run it again.

## Labels

Never guessed. FR186 labels are used as they are; FR186 known-wrong fixtures are excluded as redReplay excludes them. A decision whose
right answer the evidence does not settle is a line in `excluded.md` (run, decision, reason). `known-wrong.json` lists cases the current
code still decides wrongly, each with a reason; it only shrinks (the test fails when a listed case becomes right, so remove it then). `red-slip-c5c5u1-preload-crash` has the right answer `server fault`, which `runOutput` cannot return today, so a gate change alone cannot make it right; the fix must also teach `runOutput` that outcome.

## Adding a later run

Every collector is run from `server/`, and each one deletes and rewrites only its own family's `cases/` files and its own part of `excluded.md`
(and, for `collect-plan.ts`, the `plan-accept-` entries of `context-incomplete.json`), so any one can be run alone, or all of them in any order, and the
tree comes out byte-identical. The collectors and what they own:

| collector | cases it owns | part of `excluded.md` |
|---|---|---|
| `collect.ts` (red stage: content check, repairs, locking, set-up, the hand slip cases) | `cases/red-*.json` | the head, up to the "Already-done" heading |
| `collect-already-done.ts` | `cases/already-done-*.json` | "Already-done decisions left out" |
| `collect-plan.ts` | `cases/plan-accept-*.json` | "Plan and split acceptance decisions left out" |
| `collect-feature.ts` | `cases/feature-plan-*.json`, `cases/checks-*.json` (incl. `checks-fixup`) | "Feature plan, checks and checks fix-up decisions left out" |
| `collect-scenarios.ts` | `cases/scenario-proposal-*.json`, `cases/review-verdict-*.json` | "Scenario proposal and review verdict decisions left out" |

To add a later run, add its fixtures and diagnosis, then run all five, in the order of the table (`bun fixtures/gate-corpus/collect.ts`, then `collect-already-done.ts`,
`collect-plan.ts`, `collect-feature.ts`, `collect-scenarios.ts`): `excluded.md` is one file of those five parts in that order, and a collector keeps the parts it does not own.
Red: after the run's red fixtures are added (FR186 (5)); to label a slip from the new diagnosis, add an entry to `SLIPS` (or a hand case at the bottom of `collect.ts`) with the diagnosis path and a short quote.
A new gate family adds its cases, one adapter in `ADAPTERS` and its gate to `GATES` in the test. A slip FR221 lists needs a case whose `slip` field matches its entry in `KNOWN_SLIPS` in the test.
