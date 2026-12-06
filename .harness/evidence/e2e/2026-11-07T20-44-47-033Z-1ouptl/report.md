# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature 9c1d0154-69fe-4804-b468-7fd8d3fe49f4)
- Code commit: 49b9f35c1e20acfa77a83ddf9048c04d8795b40a
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job ccb172d3-97a9-4b53-b74f-102fb07d9600 is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job ccb172d3-97a9-4b53-b74f-102fb07d9600 is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 0.4 s
- questions: 433.0 s
- plan: 2.0 s
- total: 1080.6 s

## Package requests

- job ccb172d3-97a9-4b53-b74f-102fb07d9600, request 1: npm @cucumber/cucumber@9.5.0 (Required for running cucumber-js scenarios): allowed
- job ccb172d3-97a9-4b53-b74f-102fb07d9600, request 2: npm fs-extra@11.2.0 (Need to create src/index.html file for the test to pass.): allowed
- job ccb172d3-97a9-4b53-b74f-102fb07d9600, request 3: npm fs-extra@11.2.0 (Need to create src/index.html file for the test to pass.): allowed

## Jobs

- ccb172d3-97a9-4b53-b74f-102fb07d9600
