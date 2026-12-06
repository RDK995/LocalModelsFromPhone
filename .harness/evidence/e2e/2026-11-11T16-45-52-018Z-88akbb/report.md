# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature 2f4a857b-cc6b-4850-8cad-1ee7931af728)
- Code commit: 4bb75b401a6fdc4ecec1f65a1ba44e66578ce124
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job 2c0c29e2-088e-4754-b8af-09f3ac7cd2da is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job 2c0c29e2-088e-4754-b8af-09f3ac7cd2da is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 1.0 s
- questions: 679.5 s
- plan: 2.1 s
- total: 1613.0 s

## Package requests

- job 2c0c29e2-088e-4754-b8af-09f3ac7cd2da, request 1: npm react@19.2.3 (render the App component in Cucumber scenario): allowed
- job 2c0c29e2-088e-4754-b8af-09f3ac7cd2da, request 2: npm react-dom@19.2.3 (render to static markup in Cucumber scenario): allowed
- job 2c0c29e2-088e-4754-b8af-09f3ac7cd2da, request 3: npm @types/react@19.2.14 (type declarations for React): allowed

## Job questions

- none

## Jobs

- 2c0c29e2-088e-4754-b8af-09f3ac7cd2da
