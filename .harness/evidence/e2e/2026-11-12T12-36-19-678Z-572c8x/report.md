# End-to-end run: e2e-word-count

- Feature: e2e-word-count (feature 39c9550e-fdf6-4e44-8948-faa530b46bcc)
- Code commit: 19cd36f01d769944f56dafb0cf500ff660bde20b
- Result: FAIL
- Where it stopped: while the jobs were running, at job a4f008b6-1909-4e6f-8f72-40b6cf8391b8, with the feature in state "paused"
- The server's reason: job a4f008b6-1909-4e6f-8f72-40b6cf8391b8 became stuck: The checks were sent back 2 times for mislabelled scenarios and scenario "count words with multiple whitespace" still passes before the work although marked new.; the feature became paused: Job 2 (Add tests for word count) is stuck: The checks were sent back 2 times for mislabelled scenarios and scenario "count words with multiple whitespace" still passes before the work although marked new.
- The owner's real server: stayed idle during the run
- Summary: job a4f008b6-1909-4e6f-8f72-40b6cf8391b8 became stuck: The checks were sent back 2 times for mislabelled scenarios and scenario "count words with multiple whitespace" still passes before the work although marked new.; the feature became paused: Job 2 (Add tests for word count) is stuck: The checks were sent back 2 times for mislabelled scenarios and scenario "count words with multiple whitespace" still passes before the work although marked new.

## How long each stage took

- project: 1.0 s
- questions: 1110.8 s
- plan: 2.1 s
- job 9b33a055-ae22-4fff-990c-b8b65cfa31a3: 531.4 s
- total: 2947.7 s

## Package requests

- none

## Job questions

- job a4f008b6-1909-4e6f-8f72-40b6cf8391b8, question 0 "Which test framework and assertion style should the new tests use?": option 0 "Jest with expect(...).toBe(...)"

## Jobs

- 9b33a055-ae22-4fff-990c-b8b65cfa31a3
- a4f008b6-1909-4e6f-8f72-40b6cf8391b8
