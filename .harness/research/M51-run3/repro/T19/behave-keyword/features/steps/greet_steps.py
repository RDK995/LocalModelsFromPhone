from typing import Any

from behave import given, then, when  # pyright: ignore[reportUnknownVariableType]

from kit.greet import greet


@given('the name "{name}"')
def step_name(context: Any, name: str) -> None:
    context.name = name


@when("I greet them")
def step_greet(context: Any) -> None:
    context.greeting = greet(context.name)


@then('the greeting is "{expected}"')
def step_check(context: Any, expected: str) -> None:
    assert context.greeting == expected
