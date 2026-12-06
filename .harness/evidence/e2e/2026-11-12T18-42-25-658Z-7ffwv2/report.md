# End-to-end run: e2e-word-count

- Feature: e2e-word-count (feature cadb3ce8-9bd7-4248-acd8-43a58087a6fa)
- Code commit: a06f28f3cd9e806b74a405bc22f9d9846ef4b823
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "done"
- The server's reason: the feature is done but job dbdf320e-9fac-410e-868a-7a02c95022f1 is already_done
- The owner's real server: stayed idle during the run
- Summary: the feature is done but job dbdf320e-9fac-410e-868a-7a02c95022f1 is already_done

## How long each stage took

- project: 0.9 s
- questions: 1223.9 s
- plan: 2.1 s
- job 87718d9f-8685-49ea-a773-d6b1d2d2bb47: 234.8 s
- job c853b1f7-f63a-4653-a5c6-308ef9207733: 285.3 s
- total: 2060.6 s

## Package requests

- none

## Job questions

- job dbdf320e-9fac-410e-868a-7a02c95022f1, question 0 "In tests/word-count.steps.ts, which Cucumber test runner should the step definitions be written for?": option 0 "@cucumber/cucumber (standard)"

## Jobs

- 87718d9f-8685-49ea-a773-d6b1d2d2bb47
- c853b1f7-f63a-4653-a5c6-308ef9207733
- dbdf320e-9fac-410e-868a-7a02c95022f1
