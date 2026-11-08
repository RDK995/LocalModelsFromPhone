import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { PYTHON_COMMANDS, createProject } from "./createProject";
import { PYTHON_MENU, checkBlank, menuFor, menuStepFileContent, menuStepFilePath } from "./checkMenu";
import { runRedGate, type GateResult } from "./redGate";
import { patternRegex } from "./scenarios";

// FR167 / AC166 (a): the Python check menu catalogue and its fixed behave step file, over a project made from the Python kit.
const STEP_FILE = "features/steps/ken_menu_steps.py";
const fixedFile = (): string => {
  const content = menuStepFileContent("python");
  if (content === undefined) throw new Error("the Python menu has no step file");
  return content;
};

describe("the Python check menu catalogue (FR167)", () => {
  it("is found by language, with its own step file path; other languages have none", () => {
    expect(menuFor("python")).toBe(PYTHON_MENU);
    expect(menuFor("rust")).toBeUndefined();
    expect(menuStepFileContent("rust")).toBeUndefined();
    expect(menuStepFilePath("python")).toBe(STEP_FILE);
    expect(menuStepFilePath("typescript")).toBe("features/steps/ken-menu.steps.ts");
    expect(menuStepFilePath("rust")).toBeUndefined();
    expect(PYTHON_MENU.map((e) => `${e.keyword} ${e.phrase}`)).toEqual([
      "Given the project folder has a pyproject.toml",
      "When I read the project's pyproject.toml",
      "When I look at the project files",
      'When I run the project command "{command}"',
      'When I call the function "{name}" in "{path}" with "{value}"',
      'When I call the function "{name}" in "{path}" with no arguments',
      'Then the file "{path}" exists',
      'Then the file "{path}" does not exist',
      'Then the file "{path}" contains "{text}"',
      'Then the file "{path}" does not contain "{text}"',
      'Then pyproject.toml lists the package "{name}"',
      'Then the package "{name}" is installed',
      "Then the command succeeded",
      "Then the command failed",
      'Then the command output contains "{text}"',
      'Then the JSON file "{path}" has the key "{key}"',
      'Then the JSON file "{path}" has "{key}" set to "{value}"',
      'Then the TOML file "{path}" has the key "{key}"',
      'Then the TOML file "{path}" has "{key}" set to "{value}"',
      'Then the result is "{value}"',
      'Then the result contains "{text}"',
      'Then the call failed with a message containing "{text}"',
    ]);
  });

  it("defines every phrase exactly once under its own keyword, and nothing else", () => {
    const defined = [...fixedFile().matchAll(/^@(given|when|then|step)\((['"])(.*)\2\)$/gm)].map((m) => {
      expect(m[1]).not.toBe("step");
      return `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${m[3]}`;
    });
    const catalogue = PYTHON_MENU.map((e) => `${e.keyword} ${e.phrase}`);
    expect([...defined].sort()).toEqual([...catalogue].sort());
    expect(new Set(defined).size).toBe(defined.length);
    expect((fixedFile().match(/^@(given|when|then|step)\b/gm) ?? []).length).toBe(catalogue.length);
  });

  it("has one blank per field, and an example that matches its own phrase and no other", () => {
    for (const entry of PYTHON_MENU) {
      expect(entry.blanks.length).toBe((entry.phrase.match(/\{[^{}]*\}/g) ?? []).length);
      expect(entry.meaning.trim()).not.toBe("");
      const re = patternRegex(entry.phrase.replace(/"\{[^{}]*\}"/g, "{string}"));
      expect(re.test(entry.example)).toBe(true);
      for (const other of PYTHON_MENU) {
        if (other !== entry) expect(patternRegex(other.phrase.replace(/"\{[^{}]*\}"/g, "{string}")).test(entry.example)).toBe(false);
      }
    }
  });
});

describe("the Python menu blank rules (FR167 (3))", () => {
  const cmds = PYTHON_COMMANDS;
  it("accepts the project's own commands only, never behave", () => {
    expect(checkBlank("pycommand", "uv run pytest", cmds)).toBeUndefined();
    expect(checkBlank("pycommand", "uv run  pyright", cmds)).toBeUndefined();
    expect(checkBlank("pycommand", "uv run ruff check", cmds)).toBeUndefined();
    expect(checkBlank("pycommand", "uv run behave", cmds)).toContain("scenarios command");
    expect(checkBlank("pycommand", "bun run test", cmds)).toContain("not an allowed command");
    expect(checkBlank("pycommand", "rm -rf /", cmds)).toContain("not an allowed command");
  });
  it("checks package, function, path and text values", () => {
    expect(checkBlank("pypackage", "requests", cmds)).toBeUndefined();
    expect(checkBlank("pypackage", "my_pkg.sub-2", cmds)).toBeUndefined();
    expect(checkBlank("pypackage", "-bad", cmds)).toContain("not a package name");
    expect(checkBlank("pypackage", "a b", cmds)).toContain("not a package name");
    expect(checkBlank("pyfunction", "slugify", cmds)).toBeUndefined();
    expect(checkBlank("pyfunction", "1abc", cmds)).toContain("not a function name");
    expect(checkBlank("pyfunction", "$x", cmds)).toContain("not a function name");
    expect(checkBlank("pypath", "src/kit/a.py", cmds)).toBeUndefined();
    expect(checkBlank("pypath", "../a.py", cmds)).toContain("not a project-relative path");
    expect(checkBlank("pypath", ".venv/x", cmds)).toContain("folder checks may not look at");
    expect(checkBlank("pypath", 'a".py', cmds)).toContain("double quote");
    expect(checkBlank("pytext", "def f", cmds)).toBeUndefined();
    expect(checkBlank("pytext", 'say "hi"', cmds)).toContain("double quote");
    expect(checkBlank("pytext", "", cmds)).toContain("not usable text");
    expect(checkBlank("pyvalue", "", cmds)).toBeUndefined();
    expect(checkBlank("pyvalue", 'a"b', cmds)).toContain("double quote");
    expect(checkBlank("pyvalue", "a\nb", cmds)).toContain("not usable text");
  });
});

let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};
const drop = (path: string): void => rmSync(join(folder, path), { recursive: true, force: true });

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-py-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "menu-demo-py", language: "python" });
  folder = project.folder;
  put(STEP_FILE, fixedFile());
}, 240_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: python menu\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function behave(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["uv", "run", "behave", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}
/** Each scenario's own outcome by name (behave's JSON report), so a test never depends on totals that other files in the project could change. */
async function outcomes(scenarios: Scenario[]): Promise<Record<string, string>> {
  put("features/job.feature", featureOf(scenarios));
  const report = join(root, "outcomes.json");
  rmSync(report, { force: true });
  const proc = Bun.spawn(["uv", "run", "behave", "-f", "json", "-o", report, "--no-summary", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  const parsed = JSON.parse(readFileSync(report, "utf8")) as { elements: { name: string; status: string }[] }[];
  return Object.fromEntries(parsed.flatMap((f) => f.elements.map((e) => [e.name, e.status] as const)));
}
async function gate(scenarios: Scenario[]): Promise<GateResult> {
  put("features/job.feature", featureOf(scenarios));
  return runRedGate({ folder, language: "python", featureFiles: ["features/job.feature"], stepFiles: [STEP_FILE], timeoutMs: 120_000 });
}
const failedKinds = (r: GateResult): string[] => (r.ok ? [] : r.failures.map((f) => f.kind));

async function sh(args: string[]): Promise<{ code: number; output: string }> {
  const proc = Bun.spawn(args, { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("the fixed Python step file passes the kit's checks", () => {
  it("is clean under pyright (strict) and ruff", async () => {
    const pyright = await sh(["uv", "run", "pyright"]);
    expect(pyright.output).toContain("0 errors");
    expect(pyright.code).toBe(0);
    const ruff = await sh(["uv", "run", "ruff", "check"]);
    expect(ruff.output).toContain("All checks passed");
    expect(ruff.code).toBe(0);
  }, 240_000);
});

describe("file, pyproject and package steps", () => {
  const THENS = [
    'Then the file "src/kit/menu_demo.py" exists',
    'Then the file "src/kit/menu_demo.py" contains "def hello"',
    'Then the file "src/kit/menu_old.py" does not exist',
    'Then the file "src/kit/menu_demo.py" does not contain "TODO"',
    'Then pyproject.toml lists the package "INICONFIG"',
    'Then the package "behave" is installed',
    'Then the package "no-such-package-xyz" is installed',
  ];
  it("each Then fails by assertion before, and passes after", async () => {
    drop("src/kit/menu_demo.py");
    put("src/kit/menu_old.py", "x = 1\n");
    const before = [
      { name: "a", steps: [THENS[0]!] },
      { name: "b", steps: [THENS[1]!] },
      { name: "c", steps: [THENS[2]!] },
      { name: "d", steps: [THENS[3]!] },
      { name: "e", steps: ["When I read the project's pyproject.toml", THENS[4]!] },
    ];
    const g = await gate(before);
    expect(g).toEqual({ ok: true });
    const b = await behave(before);
    expect(b.output).toContain("ASSERT FAILED");
    expect(b.output).toContain("found no such file");
    expect(b.output).toContain("found it in the project folder");
    expect(b.output).toContain("found these packages:");
    put("src/kit/menu_demo.py", "def hello() -> str:\n    return 'hi'\n");
    drop("src/kit/menu_old.py");
    const pyproject = await Bun.file(join(folder, "pyproject.toml")).text();
    put("pyproject.toml", pyproject.replace("dependencies = []", 'dependencies = ["Iniconfig>=1; python_version >= \'3\'"]'));
    const after = await behave(
      THENS.slice(0, 6).map((then, i) => ({ name: `s${i}`, steps: [...(i === 4 ? ["When I read the project's pyproject.toml"] : []), then] }))
        .concat([{ name: "group", steps: ["When I read the project's pyproject.toml", 'Then pyproject.toml lists the package "PyRight"'] }])
    );
    expect(after.output).toContain("7 scenarios passed, 0 failed");
    expect(after.code).toBe(0);
  }, 240_000);

  it("a missing package fails the installed step by assertion", async () => {
    const r = await behave([{ name: "p", steps: [THENS[6]!] }]);
    expect(r.output).toContain("ASSERT FAILED");
    expect(r.output).toContain("found no such package in the environment");
  }, 120_000);

  it("fails by assertion on a directory, and a Given for a missing pyproject.toml", async () => {
    const r = await behave([
      { name: "dir", steps: ['Then the file "src" contains "x"'] },
      { name: "dir2", steps: ['Then the file "src" does not contain "x"'] },
      { name: "nopy", steps: ['Then pyproject.toml lists the package "zzz"'] },
    ]);
    expect(r.output).toContain("is a directory, not a file");
    expect(r.output).toContain("0 scenarios passed, 3 failed");
    const original = await Bun.file(join(folder, "pyproject.toml")).text();
    drop("pyproject.toml");
    const g = await behave([{ name: "given", steps: ["Given the project folder has a pyproject.toml"] }, { name: "read", steps: ["When I read the project's pyproject.toml", 'Then pyproject.toml lists the package "x"'] }]);
    expect(g.output).toContain("found no pyproject.toml in the project folder");
    expect(g.output).toContain("pyproject.toml could not be read");
    put("pyproject.toml", original);
    expect(g.output).toContain("0 scenarios passed, 2 failed");
  }, 120_000);
});

describe("command steps", () => {
  it("record the command; Thens fail by assertion before and pass after; a bad command is recorded, not raised", async () => {
    // Set up exactly the files this test relies on: test_menu.py is the only test file, so `uv run pytest` depends on nothing else.
    for (const f of readdirSync(join(folder, "tests"))) if (f.endsWith(".py")) drop(`tests/${f}`);
    put("tests/test_menu.py", "def test_x() -> None:\n    assert 1 == 2\n");
    const run = 'When I run the project command "uv run pytest"';
    const before = [
      { name: "ok", steps: [run, "Then the command succeeded"] },
      { name: "out", steps: [run, 'Then the command output contains "2 passed"'] },
      { name: "none", steps: ["Then the command succeeded"] },
    ];
    expect(await gate(before)).toEqual({ ok: true });
    const b = await behave(before);
    expect(b.output).toContain("ASSERT FAILED");
    expect(b.output).toContain('command "uv run pytest" exited with 1');
    expect(b.output).toContain("no project command was run before this step");
    expect(await outcomes(before)).toEqual({ ok: "failed", out: "failed", none: "failed" });
    put("tests/test_menu.py", "def test_x() -> None:\n    assert 1 + 1 == 2  # fine\n");
    const afterScenarios = [
      { name: "ok", steps: [run, "Then the command succeeded", 'Then the command output contains "1 passed"'] },
      { name: "bad", steps: ['When I run the project command "definitely-not-a-program-xyz"', "Then the command failed"] },
      { name: "unbalanced", steps: ["When I run the project command \"uv run 'pytest\"", "Then the command failed"] },
    ];
    // A command that did not run is recorded, not raised: "the command failed" then fails by assertion naming that it did not run.
    expect(await outcomes(afterScenarios)).toEqual({ ok: "passed", bad: "failed", unbalanced: "failed" });
    const after = await behave(afterScenarios);
    expect(after.output).toContain("ASSERT FAILED");
    expect(after.output).toContain("did not run");
    expect(after.output).not.toContain("Traceback");
    put("tests/test_menu.py", "def test_x() -> None:\n    assert 1 == 2\n");
    const failing = [{ name: "f", steps: [run, "Then the command failed", 'Then the command output contains "1 failed"'] }];
    expect(await outcomes(failing)).toEqual({ f: "passed" });
    drop("tests/test_menu.py");
  }, 240_000);

  it("I look at the project files records rather than raises", async () => {
    const r = await behave([{ name: "look", steps: ["When I look at the project files", 'Then the file "pyproject.toml" exists'] }]);
    expect(r.code).toBe(0);
  }, 120_000);
});

describe("JSON and TOML file steps", () => {
  const THENS = [
    'Then the JSON file "data/config.json" has the key "server.port"',
    'Then the JSON file "data/config.json" has "server.port" set to "8080"',
    'Then the JSON file "data/config.json" has "server.debug" set to "true"',
    'Then the TOML file "settings.toml" has the key "tool.line-length"',
    'Then the TOML file "settings.toml" has "tool.line-length" set to "100"',
    'Then the TOML file "pyproject.toml" has "tool.ruff.line-length" set to "100"',
  ];
  it("fail by assertion before the value is there, and pass after", async () => {
    put("data/config.json", JSON.stringify({ server: { debug: false } }));
    put("settings.toml", "[tool]\nname = 'x'\n");
    const before = THENS.map((then, i) => ({ name: `t${i}`, steps: [then] }));
    const g = await gate(before.slice(0, 5));
    expect(failedKinds(g).join()).toBe("");
    const b = await behave(before.slice(0, 5));
    expect(b.output).toContain("ASSERT FAILED");
    expect(b.output).toContain("the value there is");
    expect(b.output).toContain('has no value at "tool.line-length"');
    put("data/config.json", JSON.stringify({ server: { port: 8080, debug: true } }));
    put("settings.toml", "[tool]\nline-length = 100\n");
    const after = await behave(before);
    expect(after.output).toContain("6 scenarios passed, 0 failed");
    expect(after.code).toBe(0);
  }, 240_000);

  it("fail by assertion for a missing file, a directory, and text that is not valid", async () => {
    put("bad.json", "{ // no\n}");
    put("bad.toml", "= nope");
    const r = await behave([
      { name: "missing", steps: ['Then the JSON file "nothing.json" has the key "a"'] },
      { name: "directory", steps: ['Then the TOML file "src" has the key "a"'] },
      { name: "bad json", steps: ['Then the JSON file "bad.json" has the key "a"'] },
      { name: "bad toml", steps: ['Then the TOML file "bad.toml" has the key "a"'] },
    ]);
    expect(r.output).toContain("0 scenarios passed, 4 failed");
    expect(r.output).toContain("found no such file");
    expect(r.output).toContain("is a directory");
    expect(r.output).toContain("is not plain JSON");
    expect(r.output).toContain("is not valid TOML");
  }, 120_000);
});

describe("function steps", () => {
  const SLUG = 'When I call the function "slugify" in "src/kit/menu_slug.py" with "Hello World"';
  const ITEMS = 'When I call the function "load_items" in "src/kit/menu_items.py" with no arguments';
  const BOOM = 'When I call the function "fail" in "src/kit/menu_boom.py" with "empty name"';
  const writeAll = (): void => {
    put("src/kit/menu_slug.py", "def slugify(text: str) -> str:\n    return text.lower().replace(' ', '-')\n");
    put("src/kit/menu_items.py", "async def load_items() -> list[str]:\n    return ['apple', 'pear']\n");
    put("src/kit/menu_boom.py", "def fail(name: str) -> str:\n    raise ValueError(f'rejected: {name}')\n\n\nnot_fn = 3\n");
  };

  it("fail by assertion naming the error before the file exists, and pass after", async () => {
    for (const f of ["slug", "items", "boom"]) drop(`src/kit/menu_${f}.py`);
    const before = [
      { name: "sync", steps: [SLUG, 'Then the result is "hello-world"'] },
      { name: "async", steps: [ITEMS, 'Then the result contains "apple"'] },
      { name: "raises", steps: [BOOM, 'Then the call failed with a message containing "empty name"'] },
    ];
    expect(await gate(before)).toEqual({ ok: true });
    const b = await behave(before);
    expect(b.output).toContain("ASSERT FAILED");
    expect(b.output).toContain('no such file "src/kit/menu_slug.py"');
    expect(b.output).toContain('no such file "src/kit/menu_boom.py"');
    writeAll();
    const after = await behave([
      { name: "sync", steps: [SLUG, 'Then the result is "hello-world"', 'Then the result contains "world"'] },
      { name: "async", steps: [ITEMS, 'Then the result contains "apple"'] },
      { name: "raises", steps: [BOOM, 'Then the call failed with a message containing "empty name"'] },
    ]);
    expect(after.output).toContain("3 scenarios passed, 0 failed");
    expect(after.code).toBe(0);
  }, 240_000);

  it("a result Then fails by assertion on a wrong result, and when the call raised", async () => {
    writeAll();
    const r = await behave([
      { name: "wrong is", steps: [SLUG, 'Then the result is "nope"'] },
      { name: "wrong contains", steps: [SLUG, 'Then the result contains "nope"'] },
      { name: "raised", steps: [BOOM, 'Then the result is "x"'] },
      { name: "wrong message", steps: [BOOM, 'Then the call failed with a message containing "other"'] },
    ]);
    expect(r.output).toContain("0 scenarios passed, 4 failed");
    expect(r.output).toContain("ASSERT FAILED");
    expect(r.output).toContain('the result is "hello-world"');
    expect(r.output).toContain("the call raised an error (rejected: empty name)");
    expect(r.output).toContain('the error message is "rejected: empty name"');
  }, 120_000);

  it("names a missing function, a non-function, a broken file, nothing called, and a call that did not fail", async () => {
    writeAll();
    put("src/kit/menu_broken.py", "def broken(:\n");
    const r = await behave([
      { name: "no function", steps: ['When I call the function "nothing" in "src/kit/menu_slug.py" with "x"', 'Then the result is "x"'] },
      { name: "not a function", steps: ['When I call the function "not_fn" in "src/kit/menu_boom.py" with no arguments', 'Then the result is "3"'] },
      { name: "broken", steps: ['When I call the function "broken" in "src/kit/menu_broken.py" with no arguments', 'Then the result is "x"'] },
      { name: "directory", steps: ['When I call the function "f" in "src" with no arguments', 'Then the result is "x"'] },
      { name: "nothing called", steps: ['Then the result is "x"'] },
      { name: "nothing called failed", steps: ['Then the call failed with a message containing "x"'] },
      { name: "succeeded", steps: [SLUG, 'Then the call failed with a message containing "x"'] },
      { name: "no function failed", steps: ['When I call the function "nothing" in "src/kit/menu_slug.py" with "x"', 'Then the call failed with a message containing "x"'] },
      { name: "wrong arity", steps: ['When I call the function "slugify" in "src/kit/menu_slug.py" with no arguments', 'Then the call failed with a message containing "argument"'] },
    ]);
    drop("src/kit/menu_broken.py");
    expect(r.output).toContain("1 scenario passed, 8 failed");
    expect(r.output).toContain("ASSERT FAILED");
    expect(r.output).toContain('has no such function "nothing"');
    expect(r.output).toContain("is not a function");
    expect(r.output).toContain("could not be loaded");
    expect(r.output).toContain("is a directory, not a file");
    expect(r.output).toContain("no function was called before this step");
    expect(r.output).toContain("the call succeeded and did not fail");
    for (const f of ["slug", "items", "boom"]) drop(`src/kit/menu_${f}.py`);
  }, 120_000);
});

// M63zzv-AC1: every Then in the menu has a fail-by-assertion-before case (through runRedGate) and a pass-after case, by construction of this table.
describe("every Then step fails by assertion before and passes after", () => {
  type Case = { before: string[]; setBefore: () => void; after: string[]; setAfter: () => void };
  const READ = "When I read the project's pyproject.toml";
  const CALL = 'When I call the function "slugify" in "src/kit/cov_slug.py" with "Hello World"';
  const SLUG_OK = "def slugify(text: str) -> str:\n    return text.lower().replace(' ', '-')\n";
  const RUN = 'When I run the project command "uv run pytest"';
  const testFile = (passes: boolean): (() => void) => () => put("tests/test_cov.py", `def test_x() -> None:\n    assert ${passes ? "1 == 1" : "1 == 2"}\n`);
  let pyproject = "";
  const withDependencies = (list: string): string => pyproject.replace(/^dependencies = \[.*\]$/m, `dependencies = [${list}]`);
  const noop = (): void => {};
  const CASES: Record<string, Case> = {
    'the file "{path}" exists': {
      before: ['Then the file "cov/a.txt" exists'], setBefore: () => drop("cov/a.txt"), after: ['Then the file "cov/a.txt" exists'], setAfter: () => put("cov/a.txt", "x\n"),
    },
    'the file "{path}" does not exist': {
      before: ['Then the file "cov/b.txt" does not exist'], setBefore: () => put("cov/b.txt", "x\n"), after: ['Then the file "cov/b.txt" does not exist'], setAfter: () => drop("cov/b.txt"),
    },
    'the file "{path}" contains "{text}"': {
      before: ['Then the file "cov/c.txt" contains "needle"'], setBefore: () => put("cov/c.txt", "hay\n"), after: ['Then the file "cov/c.txt" contains "needle"'], setAfter: () => put("cov/c.txt", "needle\n"),
    },
    'the file "{path}" does not contain "{text}"': {
      before: ['Then the file "cov/d.txt" does not contain "needle"'], setBefore: () => put("cov/d.txt", "needle\n"), after: ['Then the file "cov/d.txt" does not contain "needle"'], setAfter: () => put("cov/d.txt", "hay\n"),
    },
    'pyproject.toml lists the package "{name}"': {
      before: [READ, 'Then pyproject.toml lists the package "colorama"'], setBefore: () => put("pyproject.toml", withDependencies("")),
      after: [READ, 'Then pyproject.toml lists the package "colorama"'], setAfter: () => put("pyproject.toml", withDependencies('"colorama>=0.4"')),
    },
    'the package "{name}" is installed': {
      before: ['Then the package "no-such-package-xyz" is installed'], setBefore: noop, after: ['Then the package "behave" is installed'], setAfter: noop,
    },
    "the command succeeded": { before: [RUN, "Then the command succeeded"], setBefore: testFile(false), after: [RUN, "Then the command succeeded"], setAfter: testFile(true) },
    "the command failed": { before: [RUN, "Then the command failed"], setBefore: testFile(true), after: [RUN, "Then the command failed"], setAfter: testFile(false) },
    'the command output contains "{text}"': {
      before: [RUN, 'Then the command output contains "1 passed"'], setBefore: testFile(false), after: [RUN, 'Then the command output contains "1 passed"'], setAfter: testFile(true),
    },
    'the JSON file "{path}" has the key "{key}"': {
      before: ['Then the JSON file "cov/c.json" has the key "a.b"'], setBefore: () => put("cov/c.json", '{"a": {}}'), after: ['Then the JSON file "cov/c.json" has the key "a.b"'], setAfter: () => put("cov/c.json", '{"a": {"b": 1}}'),
    },
    'the JSON file "{path}" has "{key}" set to "{value}"': {
      before: ['Then the JSON file "cov/c.json" has "a.b" set to "2"'], setBefore: () => put("cov/c.json", '{"a": {"b": 1}}'), after: ['Then the JSON file "cov/c.json" has "a.b" set to "2"'], setAfter: () => put("cov/c.json", '{"a": {"b": 2}}'),
    },
    'the TOML file "{path}" has the key "{key}"': {
      before: ['Then the TOML file "cov/c.toml" has the key "tool.name"'], setBefore: () => put("cov/c.toml", "[tool]\n"), after: ['Then the TOML file "cov/c.toml" has the key "tool.name"'], setAfter: () => put("cov/c.toml", "[tool]\nname = 'x'\n"),
    },
    'the TOML file "{path}" has "{key}" set to "{value}"': {
      before: ['Then the TOML file "cov/c.toml" has "tool.name" set to "y"'], setBefore: () => put("cov/c.toml", "[tool]\nname = 'x'\n"), after: ['Then the TOML file "cov/c.toml" has "tool.name" set to "y"'], setAfter: () => put("cov/c.toml", "[tool]\nname = 'y'\n"),
    },
    'the result is "{value}"': {
      before: [CALL, 'Then the result is "hello-world"'], setBefore: () => drop("src/kit/cov_slug.py"), after: [CALL, 'Then the result is "hello-world"'], setAfter: () => put("src/kit/cov_slug.py", SLUG_OK),
    },
    'the result contains "{text}"': {
      before: [CALL, 'Then the result contains "world"'], setBefore: () => drop("src/kit/cov_slug.py"), after: [CALL, 'Then the result contains "world"'], setAfter: () => put("src/kit/cov_slug.py", SLUG_OK),
    },
    'the call failed with a message containing "{text}"': {
      before: [CALL, 'Then the call failed with a message containing "boom"'], setBefore: () => put("src/kit/cov_slug.py", SLUG_OK),
      after: [CALL, 'Then the call failed with a message containing "boom"'], setAfter: () => put("src/kit/cov_slug.py", "def slugify(text: str) -> str:\n    raise ValueError('boom ' + text)\n"),
    },
  };
  const thens = PYTHON_MENU.filter((e) => e.keyword === "Then");

  it("has a case for every Then in the menu, and for nothing else", () => {
    expect(Object.keys(CASES).sort()).toEqual(thens.map((e) => e.phrase).sort());
    for (const e of thens) {
      expect(CASES[e.phrase]!.before.some((s) => s.startsWith("Then ") && patternRegex(`Then ${e.phrase}`.replace(/"\{[^{}]*\}"/g, "{string}")).test(s))).toBe(true);
    }
  });

  for (const e of thens) {
    it(`Then ${e.phrase}`, async () => {
      pyproject = pyproject || (await Bun.file(join(folder, "pyproject.toml")).text());
      for (const f of readdirSync(join(folder, "tests"))) if (f.endsWith(".py")) drop(`tests/${f}`);
      const c = CASES[e.phrase]!;
      c.setBefore();
      const scenarios = (steps: string[]): Scenario[] => [{ name: "case", steps }];
      expect(await gate(scenarios(c.before))).toEqual({ ok: true });
      const before = await behave(scenarios(c.before));
      expect(before.output).toContain("ASSERT FAILED");
      expect(await outcomes(scenarios(c.before))).toEqual({ case: "failed" });
      c.setAfter();
      expect(await outcomes(scenarios(c.after))).toEqual({ case: "passed" });
      put("pyproject.toml", pyproject);
      for (const f of ["tests/test_cov.py", "src/kit/cov_slug.py"]) drop(f);
      drop("cov");
    }, 240_000);
  }
});
