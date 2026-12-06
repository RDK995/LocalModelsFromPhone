# End-to-end run: e2e-word-count

- Feature: e2e-word-count (feature b029822d-c5b2-499b-8384-852e5b281d2b)
- Code commit: b1377e08d8804c95333d13dd6bd5cf1925203f3f
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job eefe21e4-f67c-49cb-9ffd-3b39fe7ee0d4 is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job eefe21e4-f67c-49cb-9ffd-3b39fe7ee0d4 is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 0.7 s
- questions: 3471.6 s
- plan: 2.1 s
- job da59b177-5343-4d03-baf4-0484e9b1946a: 886.5 s
- total: 5807.6 s

## Package requests

- none

## Job questions

- job eefe21e4-f67c-49cb-9ffd-3b39fe7ee0d4, question 0 "Should the Cucumber feature file reuse the existing `countWords` step definitions from Job 1, or define new steps for this feature?": option 0 "Reuse existing `countWords` step definitions"

## Out-of-task warnings

- eefe21e4-f67c-49cb-9ffd-3b39fe7ee0d4: task 1: features/word_count.test.ts reads src/word_count.ts, which no task owns; let through

## Jobs

- da59b177-5343-4d03-baf4-0484e9b1946a
- eefe21e4-f67c-49cb-9ffd-3b39fe7ee0d4
