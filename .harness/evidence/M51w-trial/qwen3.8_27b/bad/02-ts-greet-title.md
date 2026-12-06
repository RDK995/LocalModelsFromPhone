## 02-ts-greet-title (bad)

Final state: stuck - The plan was rejected 2 times: The model call failed: Ollama /api/chat failed: 503. Checks frozen: true.

- Scenario review 1: fail
  - Greet with title and name: The Then expects the greeting to contain the title 'Dr', but no step provides that title. The Given only sets the name 'Ada' and the When is the existing library step 'I greet them', which has no way to pass a title. Correct code could not produce 'Hello, Dr Ada!' from these steps because the title is never given to the function.
  - Greet with name only: Labelled 'new' but this is existing behaviour the project already has (the step library already contains 'the name {string}', 'I greet them', and 'the greeting is {string}', and the owner says greet('Ada') 'still' returns 'Hello, Ada!'). It should be labelled 'keeps working'.
- Scenario review 2: fail
  - Greet with title and name: The Then expects the greeting to contain the title 'Dr', but no step provides that title. The Given only sets the name 'Ada' and the When is the existing library step 'I greet them', which has no way to pass a title. Correct code could not produce 'Hello, Dr Ada!' from these steps because the title is never given to the function.
  - Greet with name only: Labelled 'new' but this is existing behaviour the project already has (the step library already contains 'the name {string}', 'I greet them', and 'the greeting is {string}', and the owner says greet('Ada') 'still' returns 'Hello, Ada!'). It should be labelled 'keeps working'.
- Scenario review 3: fail
  - Greet with title and name: The Then expects the greeting to contain the title 'Dr', but no step provides that title. The Given only sets the name 'Ada' and the When is the existing library step 'I greet them', which has no way to pass a title. Correct code could not produce 'Hello, Dr Ada!' from these steps because the title is never given to the function.
  - Greet with name only: Labelled 'new' but this is existing behaviour the project already has (the step library already contains 'the name {string}', 'I greet them', and 'the greeting is {string}', and the owner says greet('Ada') 'still' returns 'Hello, Ada!'). It should be labelled 'keeps working'.
- Scenario review 4: fail
  - Greet with title and name: The Then expects the greeting to contain the title 'Dr', but no step provides that title. The Given only sets the name 'Ada' and the When is the existing library step 'I greet them', which has no way to pass a title. Correct code could not produce 'Hello, Dr Ada!' from these steps because the title is never given to the function.
  - Greet with name only: Labelled 'new' but this is existing behaviour the project already has (the step library already contains 'the name {string}', 'I greet them', and 'the greeting is {string}', and the owner says greet('Ada') 'still' returns 'Hello, Ada!'). It should be labelled 'keeps working'.
- Step definitions attempt 1: writer invalid (The file "features/steps/greet.steps.ts" already exists. Only new step-definition files may be written; do not rewrite existing ones.)
- Step definitions attempt 2: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/greet-then.steps.ts
  - step-definition review: pass
  - red gate: passed
