# End-to-end run: e2e-word-count

- Feature: e2e-word-count (feature a3e897fe-b41c-4c26-8d35-4fe8795b4558)
- Code commit: 97acb40a32963633bcd87b9aa5979cac2249dddb
- Result: FAIL
- Where it stopped: in the questions stage, with the feature in state "paused"
- The server's reason: the feature became paused: The checks fix-up (feature checks for jobs 2 and 3) did not fit the expected form 3 times: the feature checks do not fit the scenario form: Scenario "feature file defines the Word count feature title", step "When I run the project command {string}": "bunx cucumber features/word-count.feature --dry-run" is not an allowed command; use the project's unit, typecheck or lint command, or "bun run <script>".
- The owner's real server: stayed idle during the run
- Summary: the feature became paused: The checks fix-up (feature checks for jobs 2 and 3) did not fit the expected form 3 times: the feature checks do not fit the scenario form: Scenario "feature file defines the Word count feature title", step "When I run the project command {string}": "bunx cucumber features/word-count.feature --dry-run" is not an allowed command; use the project's unit, typecheck or lint command, or "bun run <script>".

## How long each stage took

- project: 0.6 s
- questions: 2426.1 s
- total: 2426.7 s

## Package requests

- none

## Job questions

- none

## Jobs

- none
