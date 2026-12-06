## 04-py-farewell (bad)

Final state: stuck - The step definitions failed their checks 4 times; the last failure was the step-definition review.. Checks frozen: false.

- Scenario review 1: fail
  - Verify farewell message for a specific user (new): The 'When' step 'I greet them' does not match the expected behavior: it should call `farewell(name)` (not 'greet'), and the step library entry 'I greet them' likely implies a greeting function, not a farewell function. Additionally, the step should be rephrased to call the farewell function, not use ambiguous 'greet' terminology.
  - Verify pytest test exists for farewell function (new): This scenario tests the test tooling (pytest execution) rather than actual *behaviour* of the `farewell` function. Scenarios should verify behavior of the system, not the test framework's operation (e.g., 'all tests pass' is a test-runner concern, not user-facing behavior). Also, 'the file tests/test_farewell.py exists' is not a behavior — it's a implementation detail.
  - Verify pytest test exists for farewell function (new): Step 'When pytest is run on tests/test_farewell.py' is not a plain English sentence describing user behavior; it's a tooling instruction, violating plain-language step requirement.
- Scenario review 2: fail
  - Verify farewell message for a specific user (new): Step 'When I greet them' does not match the intended behavior: it uses 'greet/greeting' terminology instead of 'farewell', and there is no 'greeting' function defined — the requirement is to test a 'farewell(name)' function. This step is inconsistent with the feature being implemented.
  - Verify pytest test exists for farewell function (new): Scenario tests the test tooling (pytest execution result) rather than user-facing behavior. Additionally, the step 'the file tests/test_farewell.py exists (new)' is not plain English and mixes test infrastructure with behavior description.
- Scenario review 3: fail
  - Verify farewell message for a specific user (new): Step 'When I greet them' does not correspond to any existing step in the project's step library, and the expected behavior is a farewell message, not a greeting. The When step should invoke farewell('Ken'), not 'greet them'.
  - Verify pytest test exists for farewell function (new): Scenarios should describe behavior, not test tooling mechanics (e.g., 'pytest is run', 'all tests pass'). This scenario tests the test runner rather than actual code behavior, violating rule (5).
- Scenario review 4: fail
  - Verify farewell message for a specific user (new): The When step 'I greet them' does not call the farewell() function; it's ambiguous and inconsistent with the behavior being tested (farewell should be called, not a 'greet' action). Also, the Given step 'the function farewell is defined...' is implementation detail, not a behavior precondition.
- Step definitions attempt 1: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/farewell_steps.py
  - step-definition review: fail
    - the function farewell is defined in src/kit/farewell.py: The step definition does nothing (pass); it should verify that the farewell function exists and is callable, e.g., by importing it. Without this check, the step does not enforce the requirement stated in the feature.
- Step definitions attempt 2: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/farewell_steps.py
  - step-definition review: fail
    - the function farewell is defined in src/kit/farewell.py: The step definition does not actually verify or import the farewell function; it's a no-op (pass), but the scenario expects the farewell function to be available for the 'When I greet them' step. Since the step doesn't ensure the function exists or is accessible, it violates requirement (1): the step definition does not do what its step's words say.
- Step definitions attempt 3: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/farewell_steps.py
  - step-definition review: fail
    - the function farewell is defined in src/kit/farewell.py: The step definition does nothing to verify or define the farewell function; it just passes. This step should either assert the function exists (by importing it) or define it (if the test runner supports dynamic definition). Since the approved feature expects the function to exist in src/kit/farewell.py, the step must verify that the function is importable and has the expected signature.
- Step definitions attempt 4: writer ok
  - lint/typecheck: passed, fixed automatically: features/steps/farewell_steps.py
  - step-definition review: fail
    - the function farewell is defined in src/kit/farewell.py: The step definition does not actually verify or import the `farewell` function; it just passes without doing anything. To support the 'When I greet them' step (implied by the scenario), the function must be importable and callable, so this step should import and make the function available in context (e.g., context.farewell = farewell from src.kit.farewell). Without this, the next 'When' step ('I greet them') cannot work.
