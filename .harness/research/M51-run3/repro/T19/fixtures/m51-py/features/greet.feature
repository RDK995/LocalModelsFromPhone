Feature: Greeting
  Scenario: Greet a person by name
    Given the name "Ken"
    When I greet them
    Then the greeting is "Hello, Ken!"
