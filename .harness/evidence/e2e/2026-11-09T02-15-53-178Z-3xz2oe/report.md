# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature 12f27867-df2c-4a05-8734-2a8ce75f9d56)
- Code commit: c986637850b6c61852ad14131961ab1a0a613fde
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job 4f8ed6f5-03a8-43c2-a815-13c7f957f46a is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job 4f8ed6f5-03a8-43c2-a815-13c7f957f46a is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 0.7 s
- questions: 665.5 s
- plan: 2.0 s
- total: 1079.9 s

## Package requests

- job 4f8ed6f5-03a8-43c2-a815-13c7f957f46a, request 1: npm bunfig.toml@0.0.0 (Need to configure bun to use global test functions (describe, it) since the test file uses them without importing.): allowed

## Job questions

- none

## Jobs

- 4f8ed6f5-03a8-43c2-a815-13c7f957f46a
