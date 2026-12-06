Feature: T19 keyword probe built from run3 05 steps
  Scenario: And under When
    Given the name "Ken"
    When I greet them
    And the name "Ken"

  Scenario: Then with a when-phrase
    Given the name "Ken"
    When I greet them
    Then I greet them
