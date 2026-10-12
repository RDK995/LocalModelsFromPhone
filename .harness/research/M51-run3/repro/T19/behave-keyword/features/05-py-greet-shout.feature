Feature: greet function with optional loud argument

  Scenario: Greeting is uppercase when loud is true
    Given the greeting is "Hello, Ken!"
    When I greet them
    And the name "Ken"
    And the name "Ken"
    And the name "Ken"
    Then I greet them
    And the name "Ken"
    And the name "Ken"
    And the name "Ken"

  Scenario: Greeting is standard when loud is false
    Given the greeting is "Hello, Ken!"
    When I greet them
    And the name "Ken"
    And the name "Ken"
    And the name "Ken"
    Then I greet them
    And the name "Ken"
    And the name "Ken"
    And the name "Ken"
