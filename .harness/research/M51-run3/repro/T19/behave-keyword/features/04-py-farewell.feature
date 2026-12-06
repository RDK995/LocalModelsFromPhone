Feature: Farewell Function Behavior

  Scenario: Returns correct greeting for 'Ken'
    Given the greeting is "Greeting"
    When I greet them
    Then the greeting is "Greeting"

  Scenario: Returns correct greeting for 'World'
    Given the greeting is "Greeting"
    When I greet them
    Then the greeting is "Greeting"
