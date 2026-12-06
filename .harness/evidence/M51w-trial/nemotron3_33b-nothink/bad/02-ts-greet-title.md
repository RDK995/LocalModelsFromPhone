## 02-ts-greet-title (bad)

Final state: stuck - The step definitions failed their checks 4 times; the last failure was the step-definition review.. Checks frozen: false.

- Scenario review 1: fail
  - Greet with title and name: The Then step uses a custom string "Hello, Dr Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
  - Greet with name only: The Then step uses a custom string "Hello, Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
- Scenario review 2: fail
  - Greet with title and name: The Then step uses a custom string "Hello, Dr Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
  - Greet with name only: The Then step uses a custom string "Hello, Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
- Scenario review 3: fail
  - Greet with title and name: The Then step uses a custom string "Hello, Dr Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
  - Greet with name only: The Then step uses a custom string "Hello, Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
- Scenario review 4: fail
  - Greet with title and name: The Then step uses a custom string "Hello, Dr Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
  - Greet with name only: The Then step uses a custom string "Hello, Ada!" that is not in the existing step library, making it a step that holds code/implementation detail and is not a plain sentence.
- Step definitions attempt 1: writer invalid (The file "features/steps/greet.steps.ts" already exists. Only new step-definition files may be written; do not rewrite existing ones.)
- Step definitions attempt 2: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/greet-then.steps.ts
  - step-definition review: fail
    - verify the greeting is Hello, Dr Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
    - verify the greeting is Hello, Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
- Step definitions attempt 3: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/greet-then.steps.ts
  - step-definition review: fail
    - verify the greeting is Hello, Dr Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
    - verify the greeting is Hello, Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
- Step definitions attempt 4: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/greet-then.steps.ts
  - step-definition review: fail
    - verify the greeting is Hello, Dr Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
    - verify the greeting is Hello, Ada!: The step definition does not capture the greeting from the When step; it uses an undefined variable, so it does not do what its words say.
