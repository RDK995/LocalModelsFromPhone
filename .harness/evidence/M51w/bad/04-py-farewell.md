## 04-py-farewell (bad)

Final state: stuck - The plan was rejected 2 times: The model call failed: Ollama /api/chat failed: 503. Checks frozen: true.

- Scenario review 1: fail
  - Verify farewell message for a specific user: The When step 'I greet them' refers to a greeting action, but the requirement is to test a farewell function; the scenario should use a farewell-related action (e.g., 'I call farewell with the name'). Also, the Then step expects 'the greeting is', but the function returns a farewell message, not a greeting — this mismatch makes the scenario inconsistent with the request.
  - Verify pytest test exists for farewell function: This scenario tests the test tooling (pytest execution and pass status) rather than the actual behaviour of the farewell function. Scenarios should verify behaviour (e.g., 'farewell("Ken") returns "Goodbye, Ken!"'), not whether pytest runs or passes.
- Scenario review 2: fail
  - Verify farewell message for a specific user: The When step 'I greet them' refers to a greeting action, but the requirement is to test a farewell function; the scenario should use a farewell-related action (e.g., 'I call farewell with the name'). Also, the Then step expects 'the greeting is', but the function returns a farewell message, not a greeting — this mismatch makes the scenario inconsistent with the request.
  - Verify pytest test exists for farewell function: This scenario tests the test tooling (pytest execution and pass status) rather than the actual behaviour of the farewell function. Scenarios should verify behaviour (e.g., 'farewell("Ken") returns "Goodbye, Ken!"'), not whether pytest runs or passes.
- Scenario review 3: fail
  - Verify farewell message for a specific user: The When step 'I greet them' refers to a greeting action, but the requirement is to test a farewell function; the scenario should use a farewell-related action (e.g., 'I call farewell with the name'). Also, the Then step expects 'the greeting is', but the function returns a farewell message, not a greeting — this mismatch makes the scenario inconsistent with the request.
  - Verify pytest test exists for farewell function: This scenario tests the test tooling (pytest execution and pass status) rather than the actual behaviour of the farewell function. Scenarios should verify behaviour (e.g., 'farewell("Ken") returns "Goodbye, Ken!"'), not whether pytest runs or passes.
- Scenario review 4: fail
  - Verify farewell message for a specific user: The When step 'I greet them' refers to a greeting action, but the requirement is to test a farewell function; the scenario should use a farewell-related action (e.g., 'I call farewell with the name'). Also, the Then step expects 'the greeting is', but the function returns a farewell message, not a greeting — this mismatch makes the scenario inconsistent with the request.
  - Verify pytest test exists for farewell function: This scenario tests the test tooling (pytest execution and pass status) rather than the actual behaviour of the farewell function. Scenarios should verify behaviour (e.g., 'farewell("Ken") returns "Goodbye, Ken!"'), not whether pytest runs or passes.
- Step definitions attempt 1: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/farewell_steps.py; safe fixes resolved E501 in features/steps/farewell_steps.py
  - step-definition review: pass
  - red gate: passed
