# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature 91e245eb-430c-4261-ad31-7ca10d561994)
- Code commit: ea7623284e2f2de7ae91c569a0958bfb27e402d4
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job 49a94db8-8bbe-497b-94d6-9a72c076b526 is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job 49a94db8-8bbe-497b-94d6-9a72c076b526 is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 0.3 s
- questions: 607.6 s
- plan: 2.1 s
- job 9542ee89-38ce-4f0b-8e0d-f719cb6d0bd4: 314.5 s
- total: 1412.1 s

## Package requests

- job 49a94db8-8bbe-497b-94d6-9a72c076b526, request 1: npm @testing-library/react@16.0.0 (Required for rendering React components and querying DOM in tests): allowed
- job 49a94db8-8bbe-497b-94d6-9a72c076b526, request 2: npm @testing-library/jest-dom@6.1.0 (Required for toBeInTheDocument matcher): allowed
- job 49a94db8-8bbe-497b-94d6-9a72c076b526, request 3: npm @types/jest-dom@0.0.1 (Required for TypeScript types for jest-dom matchers like toBeInTheDocument): allowed

## Job questions

- none

## Jobs

- 9542ee89-38ce-4f0b-8e0d-f719cb6d0bd4
- 49a94db8-8bbe-497b-94d6-9a72c076b526
