Feature: Greeting

  Scenario: Greeting someone by name
    Given the name "Ada"
    When I greet them
    Then the greeting is "Hello, Ada!"
