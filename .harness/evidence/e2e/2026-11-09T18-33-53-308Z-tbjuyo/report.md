# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature a454019d-e879-4f98-81d0-44cacd0ba5e8)
- Code commit: b624c98b89aadeeb8c844e0d48ff47a8d8747163
- Result: FAIL
- Where it stopped: while the jobs were running, with the feature in state "running"
- The server's reason: job ab1b6ec1-d426-4ead-bf23-99d39c690902 is waiting for task_question, which the runner does not answer
- The owner's real server: stayed idle during the run
- Summary: job ab1b6ec1-d426-4ead-bf23-99d39c690902 is waiting for task_question, which the runner does not answer

## How long each stage took

- project: 0.9 s
- questions: 975.9 s
- plan: 2.1 s
- total: 1335.4 s

## Package requests

- job ab1b6ec1-d426-4ead-bf23-99d39c690902, request 1: npm @types/react-dom@18.2.0 (Type definitions for react-dom which are required by the project but missing from devDependencies): allowed
- job ab1b6ec1-d426-4ead-bf23-99d39c690902, request 2: npm @types/react@18.2.0 (Type definitions for React which are required by the project but missing from devDependencies): allowed
- job ab1b6ec1-d426-4ead-bf23-99d39c690902, request 3: npm typescript@5.9.3 (TypeScript compiler is needed for the project's typecheck script): allowed

## Job questions

- none

## Jobs

- ab1b6ec1-d426-4ead-bf23-99d39c690902
