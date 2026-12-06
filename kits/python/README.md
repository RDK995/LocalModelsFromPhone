# Ken Code Python starter

Fixed starter kit. Tools: uv, pytest, pyright (strict), ruff, behave. The tools are installed on
the Mac once by `ops/scripts/install-python-kit-tools.sh`; pinned versions live in `pyproject.toml`.

Run from the project folder:

| Purpose   | Command            |
|-----------|--------------------|
| unit      | `uv run pytest`    |
| typecheck | `uv run pyright`   |
| lint      | `uv run ruff check`|
| scenarios | `uv run behave`    |

The project starts empty: no source code, unit tests, scenarios or step definitions. Code goes in
`src/`, unit tests in `tests/`, scenarios in `features/` (steps in `features/steps/`). With nothing
written yet, all four commands exit 0.

Tool files that are not project code: `.gitkeep` placeholders keep the folders in git;
`conftest.py` makes pytest exit 0 when it collects no tests (it normally exits 5);
`features/placeholder.feature` has a Feature line and no Scenario, because behave exits non-zero
when it finds no `.feature` file at all. `pyproject.toml` puts `src/` on the import path for
scenarios and steps.

## Why behave

Both behave and pytest-bdd were tried on a feature with an undefined step and a step that raises
`NotImplementedError` (pending), because FR67's strict dry run must report undefined or pending steps.

- behave 1.3.3 `behave --dry-run`: the undefined step is reported (`Then ... undefined`,
  `1 undefined, 2 untested`) with a code snippet, and the exit status is 1. With only a
  pending step, the dry run exits 0 (steps are not executed); a normal `behave` run reports the
  scenario as errored (`1 error`) and exits non-zero.
- pytest-bdd 9.0.0 has no dry run. `pytest --collect-only` collects the scenario (`1 test collected`)
  and says nothing about the undefined step; only a real run fails
  (`StepDefinitionNotFoundError: Step definition is not found: When "an undefined step"`).

behave is chosen: it is the only one whose dry run detects undefined steps. It also keeps the unit
command (`uv run pytest`, collecting only `tests/`) separate from scenarios (`uv run behave`).
