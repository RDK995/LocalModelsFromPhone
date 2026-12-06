import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { allowedUnitTestCommands, checkCommand, commandArguments, LANGUAGE_TOOLS, pathCandidates } from "./allowList";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";
import type { ProjectCommands } from "./projects";
import { runFailFirst } from "./taskFailFirst";
import { runTaskChecks } from "./taskChecks";

const words = (text: string) => text.trim().split(/\s+/).filter((w) => w !== "");
const ts = (text: string, commands: ProjectCommands = TYPESCRIPT_COMMANDS) => checkCommand(words(text), commands, "typescript");
const py = (text: string, commands: ProjectCommands = PYTHON_COMMANDS) => checkCommand(words(text), commands, "python");
const reason = (r: ReturnType<typeof checkCommand>) => ("reason" in r ? r.reason : "");

describe("allow-list: allowed commands", () => {
  it("the project's FR63 commands, with extra trailing words", () => {
    const own: ProjectCommands = {
      unit: "make unit-tests",
      typecheck: "deno check",
      lint: "eslint .",
      scenarios: "npx cucumber",
      format: "prettier --write",
      lint_file: "my-lint --strict {file} --more",
      typecheck_file: "my-tc --file={file}",
    };
    for (const ok of ["make unit-tests", "make unit-tests src/a.test.ts", "deno check", "eslint .", "npx cucumber --name x", "prettier --write src", "my-lint --strict", "my-lint --strict src/a.ts", "my-tc"]) {
      expect(ts(ok, own)).toEqual({ ok: true });
    }
    // a prefix of an FR63 command, or an FR63 command word followed by something else, is not the command
    for (const bad of ["make", "make other", "eslint", "npx other", "my-lint src/a.ts"]) expect(ts(bad, own).ok).toBe(false);
  });

  it("the TypeScript tools", () => {
    const none: ProjectCommands = { unit: "", typecheck: "", lint: "", scenarios: "" };
    for (const ok of [
      "bun test",
      "bun test src/greet.test.ts",
      "bunx tsc --noEmit",
      "tsc --noEmit",
      "bunx biome lint src",
      "bunx biome format src",
      "bunx biome check src",
      "biome lint src",
      "biome format src",
      "biome check src",
      "bun --bun cucumber-js --name x",
      "bunx cucumber-js",
      "bun run test",
      "bun run typecheck",
      "bun run lint",
      "bun run scenarios",
      "bun run format",
    ]) {
      expect(ts(ok, none)).toEqual({ ok: true });
    }
    // python tools are not TypeScript tools
    expect(ts("uv run pytest", none).ok).toBe(false);
    expect(ts("pytest", none).ok).toBe(false);
  });

  it("the Python tools", () => {
    const none: ProjectCommands = { unit: "", typecheck: "", lint: "", scenarios: "" };
    for (const ok of [
      "uv run pytest",
      "uv run pytest tests/test_a.py",
      "uv run pyright",
      "uv run mypy src",
      "uv run behave",
      "uv run ruff check src",
      "uv run ruff format src",
      "pytest -q",
      "pyright",
      "mypy .",
      "behave",
      "ruff check .",
      "ruff format .",
    ]) {
      expect(py(ok, none)).toEqual({ ok: true });
    }
    expect(py("bun test", none).ok).toBe(false);
    expect(py("ruff", none).ok).toBe(false);
  });

  it("an empty FR63 command never allows everything", () => {
    const empty: ProjectCommands = { unit: "", typecheck: " ", lint: "", scenarios: "", format: "", lint_file: "{file}", typecheck_file: "" };
    expect(ts("touch pwned", empty).ok).toBe(false);
    expect(ts("rm -rf src", empty).ok).toBe(false);
  });

  it("keeps the language tools in one named list", () => {
    expect(LANGUAGE_TOOLS.typescript.map((t) => t.join(" "))).toContain("bun test");
    expect(LANGUAGE_TOOLS.python.map((t) => t.join(" "))).toContain("uv run pytest");
  });
});

describe("allow-list: refused commands", () => {
  const refused: Array<[string, string]> = [
    ["git push origin main", "push"],
    ["git merge other", "merge"],
    ["git rebase main", "rebase"],
    ["git status", "git"],
    ["curl https://example.com", "curl"],
    ["wget x", "wget"],
    ["/usr/bin/curl x", "/usr/bin/curl"],
    ["./node_modules/.bin/tsc", "./node_modules/.bin/tsc"],
    ["bun add left-pad", "bun add left-pad"],
    ["bun install", "bun install"],
    ["npm test", "npm test"],
    ['sh -c "bun test"', "sh"],
    ["bunx some-other-package", "bunx some-other-package"],
    ["bun testx", "bun testx"],
    ["ssh host", "ssh"],
    ["uv add requests", "uv add"],
    ["uv pip install x", "uv pip"],
    ["pip install x", "pip"],
    ["touch pwned", "touch"],
  ];
  for (const [command, named] of refused) {
    it(`refuses ${command}`, () => {
      const t = ts(command);
      expect(t.ok).toBe(false);
      expect(reason(t)).toContain(named);
      expect(py(command).ok).toBe(false);
    });
  }

  it("refuses an empty command", () => {
    expect(checkCommand([], TYPESCRIPT_COMMANDS, "typescript").ok).toBe(false);
    expect(reason(ts("   "))).toContain("empty");
  });

  it("refuses git before anything else, even when an FR63 command names it", () => {
    const sneaky: ProjectCommands = { ...TYPESCRIPT_COMMANDS, format: "git push" };
    const r = ts("git push origin main", sneaky);
    expect(r.ok).toBe(false);
    expect(reason(r)).toContain("only by the server");
    expect(reason(r)).toContain("push");
    expect(reason(ts("GIT merge x", sneaky))).toContain("only by the server");
  });

  it("refuses a path to an executable even when it would match a prefix", () => {
    expect(ts("/usr/local/bin/bun test").ok).toBe(false);
    expect(reason(ts("bin\\tsc"))).toContain("path");
  });

  it("names the command and what is allowed when it is not on the list", () => {
    const r = reason(ts("curl https://example.com"));
    expect(r).toContain("curl https://example.com");
    expect(r).toContain("not on the allow-list");
    expect(r).toContain("bun test");
  });
});

describe("allow-list: planner commands", () => {
  const root = mkdtempSync(join(tmpdir(), "allow-list-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("a task check whose unit command is not allowed is recorded as failed and not run", async () => {
    const wt = join(root, "wt");
    mkdirSync(wt, { recursive: true });
    const marker = join(root, "marker");
    const commands: ProjectCommands = { unit: "true", typecheck: "true", lint: "true", scenarios: "true" };
    const records: any[] = [];
    const task = { goal: "g", files: ["src/a.ts"], unit_test_command: `touch ${marker}`, scenarios: [] };
    const r = await runTaskChecks({ worktree: wt, commands, language: "typescript", task, taskIndex: 0 }, (rec) => records.push(rec));
    expect(r.ok).toBe(false);
    expect(existsSync(marker)).toBe(false);
    expect(records.map((c) => `${c.check}:${c.exit_status}`)).toEqual(["lint:0", "typecheck:0", "unit:126"]);
    expect(records[2].output).toContain("not on the allow-list");
  });

  it("fail-first refuses a unit command that is not allowed and does not run it", async () => {
    const d = join(root, "repo");
    mkdirSync(join(d, "src"), { recursive: true });
    Bun.spawnSync(["git", "init", "-q"], { cwd: d });
    writeFileSync(join(d, "src/b.test.ts"), "b\n");
    const marker = join(root, "ff-marker");
    const commands: ProjectCommands = { unit: "true", typecheck: "true", lint: "true", scenarios: "true" };
    const r = await runFailFirst({ worktree: d, changed: ["src/b.test.ts"], unitTestCommand: `touch ${marker}`, taskFiles: [], commands, language: "typescript" });
    expect(existsSync(marker)).toBe(false);
    expect(r.rejected).toBe(true);
    expect(r.exitStatus).toBe(126);
    expect(r.output).toContain("not on the allow-list");
  });
});

describe("allow-list: arguments that reach outside the worktree (M44a review finding 3)", () => {
  const none: ProjectCommands = { unit: "", typecheck: "", lint: "", scenarios: "" };
  const refused: Array<[string, "ts" | "py", string]> = [
    ["bunx biome format --write /tmp/outside/file.ts", "ts", "/tmp/outside/file.ts"],
    ["bun test /some/abs/dir", "ts", "/some/abs/dir"],
    ["ruff format ../../x", "py", "../../x"],
    ["ruff check --fix ../x", "py", "../x"],
    ["uv run pytest src/../../x", "py", "src/../../x"],
    ["bun test ~/elsewhere", "ts", "~/elsewhere"],
    ["bun test ~", "ts", "~"],
    ["bunx biome check --config-path=../x", "ts", "--config-path=../x"],
    ["bun test --cwd=/tmp", "ts", "--cwd=/tmp"],
    ["uv run pytest --rootdir=~/x", "py", "--rootdir=~/x"],
    ["uv run pytest -c/etc/x.ini", "py", "-c/etc/x.ini"],
    ["bun test src\\..\\..\\x", "ts", "src\\..\\..\\x"],
  ];
  for (const [command, lang, word] of refused) {
    it(`refuses ${command}, naming ${word}`, () => {
      const r = lang === "ts" ? ts(command, none) : py(command, none);
      expect(r.ok).toBe(false);
      expect(reason(r)).toContain(`"${word}"`);
      expect(reason(r)).toContain("outside the worktree");
    });
  }

  it("refuses an outside path after one of the project's own FR63 commands", () => {
    const own: ProjectCommands = { unit: "make unit-tests", typecheck: "", lint: "", scenarios: "", format: "prettier --write" };
    expect(reason(ts("prettier --write /etc/hosts", own))).toContain('"/etc/hosts"');
    expect(reason(ts("make unit-tests ../x", own))).toContain('"../x"');
  });

  it("still accepts in-worktree relative paths and plain flags", () => {
    const none2: ProjectCommands = { unit: "", typecheck: "", lint: "", scenarios: "" };
    for (const ok of ["bun test src/a.test.ts", "bun test tests/", "bunx biome format --write src/a.ts", "bun test --timeout=5000 src/x..y.test.ts", "bunx tsc --noEmit -p tsconfig.json", "bun test -t a/b"]) {
      expect(ts(ok, none2)).toEqual({ ok: true });
    }
    for (const ok of ["uv run pytest tests/test_a.py -q", "ruff check --fix src", "ruff format .", "uv run pytest -k some_name"]) {
      expect(py(ok, none2)).toEqual({ ok: true });
    }
  });

  it("does not screen the words of the owner's own FR63 command itself, only the words after it", () => {
    const own: ProjectCommands = { unit: "", typecheck: "", lint: "", scenarios: "", format: "bun /opt/tools/probe.ts" };
    expect(ts("bun /opt/tools/probe.ts", own)).toEqual({ ok: true });
    expect(ts("bun /opt/tools/probe.ts sleep", own)).toEqual({ ok: true });
    expect(reason(ts("bun /opt/tools/probe.ts /etc/passwd", own))).toContain('"/etc/passwd"');
  });
});

describe("allow-list: shared path candidates and argument words (M44a review cycle 2, Finding 1)", () => {
  it("pathCandidates gives the word, the value after =, and the value glued to a short flag", () => {
    expect(pathCandidates("link/x.ts")).toEqual(["link/x.ts"]);
    expect(pathCandidates("--preload=link/x")).toEqual(["--preload=link/x", "link/x"]);
    expect(pathCandidates("-rlink/x")).toEqual(["-rlink/x", "link/x"]);
    expect(pathCandidates("-c=link")).toEqual(["-c=link", "link", "=link"]);
    expect(pathCandidates("--flag=")).toEqual(["--flag="]);
  });

  it("commandArguments gives the words after the longest matched command, or null when none matches", () => {
    const own: ProjectCommands = { unit: "bun test", typecheck: "", lint: "", scenarios: "", format: "bun /opt/tools/probe.ts" };
    expect(commandArguments(words("bun test ./link/a.test.ts -t name"), own, "typescript")).toEqual(["./link/a.test.ts", "-t", "name"]);
    expect(commandArguments(words("bunx biome format --write link/x.ts"), own, "typescript")).toEqual(["--write", "link/x.ts"]);
    expect(commandArguments(words("bun /opt/tools/probe.ts sleep"), own, "typescript")).toEqual(["sleep"]);
    expect(commandArguments(words("bun run format"), own, "typescript")).toEqual([]);
    expect(commandArguments(words("curl x"), own, "typescript")).toBeNull();
  });
});

describe("allowedUnitTestCommands", () => {
  it("python: the project's own unit command first, then the language test runners, without repeats", () => {
    expect(allowedUnitTestCommands(PYTHON_COMMANDS, "python")).toEqual([PYTHON_COMMANDS.unit, "uv run pytest", "pytest"].filter((c, i, a) => c && a.indexOf(c) === i));
    expect(allowedUnitTestCommands({ ...PYTHON_COMMANDS, unit: "make unit" }, "python")).toEqual(["make unit", "uv run pytest", "pytest"]);
  });
  it("typescript: with and without a project unit command", () => {
    expect(allowedUnitTestCommands({ ...TYPESCRIPT_COMMANDS, unit: "bun test" }, "typescript")).toEqual(["bun test", "bun run test"]);
    expect(allowedUnitTestCommands({ ...TYPESCRIPT_COMMANDS, unit: "" }, "typescript")).toEqual(["bun test", "bun run test"]);
    expect(allowedUnitTestCommands({ ...TYPESCRIPT_COMMANDS, unit: "deno test" }, "typescript")).toEqual(["deno test", "bun test", "bun run test"]);
  });
});
