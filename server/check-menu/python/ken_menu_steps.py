"""FR167: the fixed check menu for Python projects (server/src/jobs/checkMenu.ts lists it).

One step definition per menu phrase. Copied into a job's working copy as
features/steps/ken_menu_steps.py. FIXED FILE, APPEND-ONLY: do not edit it; a phrase once
shipped is never removed or changed in meaning. Imports only the standard library and behave;
every path is relative to the working directory; no temp folder, no install, no network.
A When never raises: it records what happened and a later Then reports it through assert.
"""

import asyncio
import importlib.util
import inspect
import json
import re
import shlex
import subprocess
import sys
import tomllib
from dataclasses import dataclass
from importlib import metadata
from pathlib import Path
from typing import Any, cast

from behave import given, then, when  # pyright: ignore

TIMEOUT_SECONDS = 120


@dataclass
class CommandRun:
    command: str
    status: int | None
    stdout: str
    stderr: str
    error: str


@dataclass
class CallRecord:
    """What a call came to: a value, an error making the call, or an exception raised."""

    kind: str  # "value", "error" or "raised"
    value: object = None
    message: str = ""


def here(path: str) -> Path:
    return Path.cwd() / path


def message_of(error: BaseException) -> str:
    return str(error) or type(error).__name__


def as_text(value: object) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value, default=str)


def file_text_now(step_text: str, path: str) -> str:
    """The text of a regular file in the project. A missing path or a directory fails by assert."""
    target = here(path)
    assert target.exists(), f"{step_text}: found no such file"
    assert target.is_file(), f'{step_text}: "{path}" is a directory, not a file'
    try:
        return target.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as error:
        raise AssertionError(
            f'{step_text}: "{path}" could not be read as text ({message_of(error)})'
        ) from error


def value_at(root: object, key_path: str) -> tuple[bool, object]:
    """The value at a dotted key path; the first item is False when the path is missing."""
    current = root
    for key in key_path.split("."):
        if not isinstance(current, dict):
            return False, None
        table = cast(dict[str, object], current)
        if key not in table:
            return False, None
        current = table[key]
    return True, current


def json_now(step_text: str, path: str) -> object:
    text = file_text_now(step_text, path)
    try:
        return cast(object, json.loads(text))
    except ValueError as error:
        raise AssertionError(
            f'{step_text}: "{path}" is not plain JSON ({message_of(error)})'
        ) from error


def toml_now(step_text: str, path: str) -> object:
    text = file_text_now(step_text, path)
    try:
        return cast(object, tomllib.loads(text))
    except tomllib.TOMLDecodeError as error:
        raise AssertionError(
            f'{step_text}: "{path}" is not valid TOML ({message_of(error)})'
        ) from error


def read_pyproject() -> dict[str, object] | str:
    """The parsed pyproject.toml, or the reason it could not be read."""
    try:
        parsed = tomllib.loads(here("pyproject.toml").read_text(encoding="utf-8"))
        return cast(dict[str, object], parsed)
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError) as error:
        return message_of(error)


def pyproject_now(context: Any, step_text: str) -> dict[str, object]:
    if getattr(context, "ken_pyproject", None) is None:
        context.ken_pyproject = read_pyproject()
    recorded = cast(dict[str, object] | str, context.ken_pyproject)
    assert not isinstance(recorded, str), (
        f"{step_text}: pyproject.toml could not be read ({recorded})"
    )
    return recorded


def normalised_name(requirement: str) -> str:
    """The PEP 503 name of a PEP 508 requirement, before extras, version or marker."""
    found = re.match(r"\s*([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?)", requirement)
    return re.sub(r"[-_.]+", "-", found.group(1)).lower() if found else ""


def listed_packages(pyproject: dict[str, object]) -> list[str]:
    """Normalised names under project.dependencies and every dependency-groups list."""
    lists: list[object] = []
    project = pyproject.get("project")
    if isinstance(project, dict):
        lists.append(cast(dict[str, object], project).get("dependencies"))
    groups = pyproject.get("dependency-groups")
    if isinstance(groups, dict):
        lists.extend(cast(dict[str, object], groups).values())
    names: list[str] = []
    for entry in lists:
        if isinstance(entry, list):
            names.extend(
                normalised_name(item) for item in cast(list[object], entry) if isinstance(item, str)
            )
    return [name for name in names if name != ""]


def command_now(context: Any, step_text: str) -> CommandRun:
    ran = getattr(context, "ken_command", None)
    assert ran is not None, f"{step_text}: no project command was run before this step"
    return cast(CommandRun, ran)


def describe_run(run: CommandRun) -> str:
    how = f"did not run ({run.error})" if run.error != "" else f"exited with {run.status}"
    return (
        f'command "{run.command}" {how}; stdout: {json.dumps(run.stdout[:500])}; '
        f"stderr: {json.dumps(run.stderr[:500])}"
    )


def call_function(name: str, path: str, args: list[str]) -> CallRecord:
    target = here(path)
    if not target.exists():
        return CallRecord("error", message=f'no such file "{path}" in the project folder')
    if not target.is_file():
        return CallRecord("error", message=f'"{path}" is a directory, not a file')
    module_name = f"ken_menu_call_{abs(hash(str(target)))}"
    try:
        spec = importlib.util.spec_from_file_location(module_name, target)
        if spec is None or spec.loader is None:
            return CallRecord("error", message=f'"{path}" cannot be loaded as a Python module')
        module = importlib.util.module_from_spec(spec)
        sys.modules[module_name] = module
        try:
            spec.loader.exec_module(module)
        finally:
            sys.modules.pop(module_name, None)
    except BaseException as error:  # noqa: BLE001
        return CallRecord("error", message=f'"{path}" could not be loaded ({message_of(error)})')
    function = cast(object, getattr(module, name, None))
    if not hasattr(module, name):
        return CallRecord("error", message=f'"{path}" has no such function "{name}"')
    if not callable(function):
        return CallRecord("error", message=f'"{name}" in "{path}" is not a function')
    try:
        result: object = function(*args)
        if inspect.isawaitable(result):
            awaitable = result

            async def wait() -> object:
                return await awaitable

            result = asyncio.run(wait())
        return CallRecord("value", value=result)
    except BaseException as error:  # noqa: BLE001
        return CallRecord("raised", message=message_of(error))


def result_now(context: Any, step_text: str) -> object:
    """The recorded result; fails by assert when nothing was called, or the call failed."""
    call = cast(CallRecord | None, getattr(context, "ken_call", None))
    assert call is not None, f"{step_text}: no function was called before this step"
    assert call.kind != "error", f"{step_text}: the function could not be called ({call.message})"
    assert call.kind != "raised", f"{step_text}: the call raised an error ({call.message})"
    return call.value


# ---------------------------------------------------------------- project, files and commands


@given("the project folder has a pyproject.toml")
def given_pyproject(context: Any) -> None:
    assert here("pyproject.toml").exists(), (
        "the project folder has a pyproject.toml: found no pyproject.toml in the project folder"
    )


@when("I read the project's pyproject.toml")
def when_read_pyproject(context: Any) -> None:
    context.ken_pyproject = read_pyproject()


@when("I look at the project files")
def when_look_at_files(context: Any) -> None:
    try:
        skipped = {".git", ".venv", "__pycache__"}
        context.ken_files = sorted(
            str(p.relative_to(Path.cwd()))
            for p in Path.cwd().rglob("*")
            if not skipped.intersection(p.relative_to(Path.cwd()).parts)
        )
    except OSError as error:
        context.ken_files = message_of(error)


@when('I run the project command "{command}"')
def when_run_command(context: Any, command: str) -> None:
    try:
        parts = shlex.split(command)
    except ValueError as error:
        context.ken_command = CommandRun(command, None, "", "", message_of(error))
        return
    if not parts:
        context.ken_command = CommandRun(command, None, "", "", "the command is empty")
        return
    try:
        done = subprocess.run(
            parts,
            cwd=Path.cwd(),
            capture_output=True,
            text=True,
            timeout=TIMEOUT_SECONDS,
            check=False,
        )
        context.ken_command = CommandRun(command, done.returncode, done.stdout, done.stderr, "")
    except subprocess.TimeoutExpired:
        context.ken_command = CommandRun(
            command, None, "", "", f"it ran longer than {TIMEOUT_SECONDS} seconds"
        )
    except (OSError, ValueError) as error:
        context.ken_command = CommandRun(command, None, "", "", message_of(error))


@then('the file "{path}" exists')
def then_file_exists(context: Any, path: str) -> None:
    assert here(path).exists(), (
        f'the file "{path}" exists: found no such file in the project folder'
    )


@then('the file "{path}" does not exist')
def then_file_not_exists(context: Any, path: str) -> None:
    assert not here(path).exists(), (
        f'the file "{path}" does not exist: found it in the project folder'
    )


@then('the file "{path}" contains "{text}"')
def then_file_contains(context: Any, path: str, text: str) -> None:
    step_text = f'the file "{path}" contains "{text}"'
    content = file_text_now(step_text, path)
    assert text in content, (
        f"{step_text}: the file does not contain it (it starts {json.dumps(content[:300])})"
    )


@then('the file "{path}" does not contain "{text}"')
def then_file_not_contains(context: Any, path: str, text: str) -> None:
    content = file_text_now(f'the file "{path}" does not contain "{text}"', path)
    assert text not in content, f'the file "{path}" does not contain "{text}": the file contains it'


@then('pyproject.toml lists the package "{name}"')
def then_lists_package(context: Any, name: str) -> None:
    step_text = f'pyproject.toml lists the package "{name}"'
    listed = listed_packages(pyproject_now(context, step_text))
    wanted = re.sub(r"[-_.]+", "-", name.strip()).lower()
    assert wanted in listed, f"{step_text}: found these packages: {', '.join(listed) or 'none'}"


@then('the package "{name}" is installed')
def then_package_installed(context: Any, name: str) -> None:
    try:
        version: str | None = metadata.version(name)
    except metadata.PackageNotFoundError:
        version = None
    assert version is not None, (
        f'the package "{name}" is installed: found no such package in the environment'
    )


@then("the command succeeded")
def then_command_succeeded(context: Any) -> None:
    run = command_now(context, "the command succeeded")
    assert run.error == "" and run.status == 0, f"the command succeeded: {describe_run(run)}"


@then("the command failed")
def then_command_failed(context: Any) -> None:
    run = command_now(context, "the command failed")
    assert run.error == "" and run.status != 0, f"the command failed: {describe_run(run)}"


@then('the command output contains "{text}"')
def then_command_output_contains(context: Any, text: str) -> None:
    step_text = f'the command output contains "{text}"'
    run = command_now(context, step_text)
    assert text in run.stdout or text in run.stderr, (
        f"{step_text}: the output does not contain it ({describe_run(run)})"
    )


# ---------------------------------------------------------------- JSON and TOML files


@then('the JSON file "{path}" has the key "{key}"')
def then_json_has_key(context: Any, path: str, key: str) -> None:
    step_text = f'the JSON file "{path}" has the key "{key}"'
    found, _ = value_at(json_now(step_text, path), key)
    assert found, f'{step_text}: "{path}" has no value at "{key}"'


@then('the JSON file "{path}" has "{key}" set to "{value}"')
def then_json_value(context: Any, path: str, key: str, value: str) -> None:
    step_text = f'the JSON file "{path}" has "{key}" set to "{value}"'
    found, actual = value_at(json_now(step_text, path), key)
    assert found, f'{step_text}: "{path}" has no value at "{key}"'
    assert as_text(actual) == value, (
        f"{step_text}: the value there is {json.dumps(as_text(actual)[:300])}"
    )


@then('the TOML file "{path}" has the key "{key}"')
def then_toml_has_key(context: Any, path: str, key: str) -> None:
    step_text = f'the TOML file "{path}" has the key "{key}"'
    found, _ = value_at(toml_now(step_text, path), key)
    assert found, f'{step_text}: "{path}" has no value at "{key}"'


@then('the TOML file "{path}" has "{key}" set to "{value}"')
def then_toml_value(context: Any, path: str, key: str, value: str) -> None:
    step_text = f'the TOML file "{path}" has "{key}" set to "{value}"'
    found, actual = value_at(toml_now(step_text, path), key)
    assert found, f'{step_text}: "{path}" has no value at "{key}"'
    assert as_text(actual) == value, (
        f"{step_text}: the value there is {json.dumps(as_text(actual)[:300])}"
    )


# ---------------------------------------------------------------- function calls


@when('I call the function "{name}" in "{path}" with "{value}"')
def when_call_with_value(context: Any, name: str, path: str, value: str) -> None:
    context.ken_call = call_function(name, path, [value])


@when('I call the function "{name}" in "{path}" with no arguments')
def when_call_with_nothing(context: Any, name: str, path: str) -> None:
    context.ken_call = call_function(name, path, [])


@then('the result is "{value}"')
def then_result_is(context: Any, value: str) -> None:
    step_text = f'the result is "{value}"'
    result = as_text(result_now(context, step_text))
    assert result == value, f"{step_text}: the result is {json.dumps(result[:300])}"


@then('the result contains "{text}"')
def then_result_contains(context: Any, text: str) -> None:
    step_text = f'the result contains "{text}"'
    result = as_text(result_now(context, step_text))
    assert text in result, (
        f"{step_text}: the result does not contain it (the result is {json.dumps(result[:300])})"
    )


@then('the call failed with a message containing "{text}"')
def then_call_failed(context: Any, text: str) -> None:
    step_text = f'the call failed with a message containing "{text}"'
    call = cast(CallRecord | None, getattr(context, "ken_call", None))
    assert call is not None, f"{step_text}: no function was called before this step"
    assert call.kind != "error", f"{step_text}: the function could not be called ({call.message})"
    assert call.kind == "raised", f"{step_text}: the call succeeded and did not fail"
    assert text in call.message, (
        f"{step_text}: the error message is {json.dumps(call.message[:300])}"
    )
