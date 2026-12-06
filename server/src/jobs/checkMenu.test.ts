import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, PYTHON_MENU, TYPESCRIPT_MENU, menuFor, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";
import { runRedGate, type GateResult } from "./redGate";
import { patternRegex } from "./scenarios";

const fixedFile = (): string => {
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  return content;
};

describe("the TypeScript check menu catalogue (FR163)", () => {
  it("has the 14 first-menu entries first, in order, found by language", () => {
    expect(menuFor("typescript")).toBe(TYPESCRIPT_MENU);
    expect(menuFor("python")).toBe(PYTHON_MENU);
    expect(menuStepFileContent("python")).toBe(readFileSync(join(import.meta.dir, "..", "..", "check-menu", "python", "ken_menu_steps.py"), "utf8"));
    expect(MENU_STEP_FILE).toBe("features/steps/ken-menu.steps.ts");
    expect(TYPESCRIPT_MENU.slice(0, 14).map((e) => `${e.keyword} ${e.phrase}`)).toEqual([
      "Given the project folder has a package.json",
      "When I read the project's package.json",
      "When I look at the project files",
      "When I run the project command {string}",
      "Then the file {string} exists",
      "Then the file {string} does not exist",
      "Then the file {string} contains {string}",
      "Then the file {string} does not contain {string}",
      "Then package.json lists the package {string}",
      "Then the package {string} is installed",
      "Then package.json has the script {string}",
      "Then the command succeeded",
      "Then the command failed",
      "Then the command output contains {string}",
    ]);
    expect(TYPESCRIPT_MENU.length).toBeGreaterThanOrEqual(14);
  });

  it("defines every phrase exactly once in the fixed file, and every definition is a catalogue phrase with the same keyword", () => {
    const defined = [...fixedFile().matchAll(/\b(Given|When|Then)\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => `${m[1]} ${m[2]}`);
    const catalogue = TYPESCRIPT_MENU.map((e) => `${e.keyword} ${e.phrase}`);
    expect([...defined].sort()).toEqual([...catalogue].sort());
    expect(new Set(defined).size).toBe(defined.length);
  });

  it("has one blank type per {string}, and an example that matches its own phrase and no other", () => {
    for (const entry of TYPESCRIPT_MENU) {
      expect(entry.blanks.length).toBe((entry.phrase.match(/\{string\}/g) ?? []).length);
      expect(entry.meaning.trim()).not.toBe("");
      expect(patternRegex(entry.phrase).test(entry.example)).toBe(true);
      for (const other of TYPESCRIPT_MENU) {
        if (other !== entry) expect(patternRegex(other.phrase).test(entry.example)).toBe(false);
      }
    }
  });
});

let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};
const drop = (path: string): void => rmSync(join(folder, path), { recursive: true, force: true });
const readManifest = (): Record<string, unknown> => JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
const writeManifest = (m: Record<string, unknown>): void => put("package.json", `${JSON.stringify(m, null, 2)}\n`);

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "menu-demo", language: "typescript" });
  folder = project.folder;
  put(MENU_STEP_FILE, fixedFile());
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function gate(feature: string): Promise<GateResult> {
  put("features/job.feature", feature);
  return runRedGate({ folder, language: "typescript", featureFiles: ["features/job.feature"], stepFiles: [MENU_STEP_FILE], timeoutMs: 120_000 });
}
const failedScenarios = (r: GateResult): Array<{ kind: string; scenario?: string }> =>
  r.ok ? [] : r.failures.map((f) => ({ kind: f.kind, scenario: f.scenario }));

type Case = { name: string; steps: string[]; fail: () => void; pass: () => void };
const GIVEN = "Given the project folder has a package.json";
const LOOK = "When I look at the project files";
const READ = "When I read the project's package.json";
const withScript = (name: string, command: string | null): void => {
  const m = readManifest();
  const scripts = { ...((m.scripts as Record<string, string> | undefined) ?? {}) };
  if (command === null) delete scripts[name];
  else scripts[name] = command;
  writeManifest({ ...m, scripts });
};
const withDevDependency = (name: string, on: boolean): void => {
  const m = readManifest();
  const dev = { ...((m.devDependencies as Record<string, string> | undefined) ?? {}) };
  if (on) dev[name] = "1.0.0";
  else delete dev[name];
  writeManifest({ ...m, devDependencies: dev });
};
const exits = (code: number, say = "", stream: "stdout" | "stderr" = "stdout"): string =>
  `${say === "" ? "" : `process.${stream}.write(${JSON.stringify(say)});\n`}process.exit(${code});\n`;

const CASES: Case[] = [
  { name: "file exists", steps: [GIVEN, LOOK, 'Then the file "marker.txt" exists'], fail: () => drop("marker.txt"), pass: () => put("marker.txt", "x") },
  { name: "file does not exist", steps: [GIVEN, LOOK, 'Then the file "gone.txt" does not exist'], fail: () => put("gone.txt", "x"), pass: () => drop("gone.txt") },
  {
    name: "file contains",
    steps: [GIVEN, LOOK, 'Then the file "note-a.txt" contains "beta"'],
    fail: () => put("note-a.txt", "alpha"),
    pass: () => put("note-a.txt", "alpha beta"),
  },
  {
    name: "file contains (no such file)",
    steps: [GIVEN, LOOK, 'Then the file "note-missing.txt" contains "beta"'],
    fail: () => drop("note-missing.txt"),
    pass: () => put("note-missing.txt", "beta"),
  },
  {
    name: "file does not contain",
    steps: [GIVEN, LOOK, 'Then the file "note-b.txt" does not contain "bad"'],
    fail: () => put("note-b.txt", "xx bad"),
    pass: () => put("note-b.txt", "xx"),
  },
  {
    name: "package listed",
    steps: [GIVEN, READ, 'Then package.json lists the package "menu-demo-pkg"'],
    fail: () => withDevDependency("menu-demo-pkg", false),
    pass: () => withDevDependency("menu-demo-pkg", true),
  },
  {
    name: "package installed",
    steps: [GIVEN, LOOK, 'Then the package "menu-demo-installed" is installed'],
    fail: () => drop("node_modules/menu-demo-installed"),
    pass: () => put("node_modules/menu-demo-installed/package.json", '{"name":"menu-demo-installed"}'),
  },
  {
    name: "script present",
    steps: [GIVEN, READ, 'Then package.json has the script "menu-demo-script"'],
    fail: () => withScript("menu-demo-script", null),
    pass: () => withScript("menu-demo-script", "echo hi"),
  },
  {
    name: "command succeeded",
    steps: [GIVEN, 'When I run the project command "bun cmd-ok.ts"', "Then the command succeeded"],
    fail: () => put("cmd-ok.ts", exits(1)),
    pass: () => put("cmd-ok.ts", exits(0)),
  },
  {
    name: "command failed",
    steps: [GIVEN, 'When I run the project command "bun cmd-bad.ts"', "Then the command failed"],
    fail: () => put("cmd-bad.ts", exits(0)),
    pass: () => put("cmd-bad.ts", exits(2)),
  },
  {
    name: "command output (stdout)",
    steps: [GIVEN, 'When I run the project command "bun cmd-out.ts"', 'Then the command output contains "menu-hello"'],
    fail: () => put("cmd-out.ts", exits(0, "other")),
    pass: () => put("cmd-out.ts", exits(0, "menu-hello")),
  },
  {
    name: "command output (stderr)",
    steps: [GIVEN, 'When I run the project command "bun cmd-err.ts"', 'Then the command output contains "menu-oops"'],
    fail: () => put("cmd-err.ts", exits(1, "other", "stderr")),
    pass: () => put("cmd-err.ts", exits(1, "menu-oops", "stderr")),
  },
  { name: "command steps with no command run", steps: [GIVEN, "Then the command succeeded"], fail: () => {}, pass: () => {} },
];

const featureOf = (cases: Case[]): string =>
  `Feature: Menu\n\n${cases.map((c) => `  Scenario: ${c.name}\n${c.steps.map((s) => `    ${s}`).join("\n")}\n`).join("\n")}`;

describe("every first-menu Then fails by assertion before and passes after (over a TypeScript-kit project)", () => {
  const checked = CASES.filter((c) => c.name !== "command steps with no command run");
  it("fails at the Then before what it checks is there", async () => {
    for (const c of checked) c.fail();
    expect(await gate(featureOf(checked))).toEqual({ ok: true });
  }, 600_000);

  it("passes once what it checks is there", async () => {
    for (const c of checked) c.pass();
    const r = await gate(featureOf(checked));
    expect(failedScenarios(r)).toEqual(checked.map((c) => ({ kind: "passed", scenario: c.name })));
  }, 600_000);

  it("a command Then fails by assertion when no command was run", async () => {
    const lonely = CASES.filter((c) => c.name === "command steps with no command run");
    const none = [
      ...lonely,
      { name: "failed with no command", steps: [GIVEN, "Then the command failed"], fail: () => {}, pass: () => {} },
      { name: "output with no command", steps: [GIVEN, 'Then the command output contains "x"'], fail: () => {}, pass: () => {} },
    ];
    expect(await gate(featureOf(none))).toEqual({ ok: true });
  }, 180_000);
});

describe("every first-menu When records rather than throws", () => {
  it("reading a missing or unparsable package.json passes the When and the Then fails by assertion", async () => {
    const saved = readFileSync(join(folder, "package.json"), "utf8");
    const feature = featureOf([
      { name: "listed", steps: [READ, 'Then package.json lists the package "x"'], fail: () => {}, pass: () => {} },
      { name: "script", steps: [READ, 'Then package.json has the script "x"'], fail: () => {}, pass: () => {} },
    ]);
    // The gate's own typecheck needs package.json, so run the scenarios directly while it is broken.
    const scenarios = async (): Promise<{ code: number; output: string }> => {
      put("features/job.feature", feature);
      return sh(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"]);
    };
    try {
      for (const state of ["unparsable", "missing"]) {
        if (state === "unparsable") writeFileSync(join(folder, "package.json"), "{ not json");
        else drop("package.json");
        const r = await scenarios();
        expect(r.output).toContain("2 scenarios (2 failed)");
        expect(r.output).toMatch(/steps \(4 passed, 2 failed\)/);
        expect(r.output).toContain("AssertionError");
        expect(r.output).toContain("package.json could not be read");
      }
    } finally {
      writeFileSync(join(folder, "package.json"), saved);
    }
  }, 300_000);

  it("running a command that fails or does not exist passes the When and the Then fails by assertion", async () => {
    put("cmd-fail.ts", exits(1));
    const feature = featureOf([
      { name: "fails", steps: ['When I run the project command "bun cmd-fail.ts"', "Then the command succeeded"], fail: () => {}, pass: () => {} },
      { name: "missing program", steps: ['When I run the project command "no-such-program-menu-xyz"', "Then the command succeeded"], fail: () => {}, pass: () => {} },
      { name: "missing program, failed", steps: ['When I run the project command "no-such-program-menu-xyz"', "Then the command failed"], fail: () => {}, pass: () => {} },
      { name: "empty command", steps: ['When I run the project command ""', "Then the command succeeded"], fail: () => {}, pass: () => {} },
    ]);
    expect(await gate(feature)).toEqual({ ok: true });
  }, 180_000);

  it("looking at the project files passes", async () => {
    const feature = featureOf([{ name: "look", steps: [GIVEN, LOOK, 'Then the file "package.json" does not exist'], fail: () => {}, pass: () => {} }]);
    // the Then fails (the file is there) but the When did not throw: that is a Then assertion failure, not a given_when_error
    expect(await gate(feature)).toEqual({ ok: true });
  }, 180_000);
});

async function sh(args: string[]): Promise<{ code: number; output: string }> {
  const proc = Bun.spawn(args, { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("the fixed file passes the kit's lint and typecheck", () => {
  it("without FR162's React settings", async () => {
    put(MENU_STEP_FILE, fixedFile());
    const lint = await sh(["bun", "run", "lint"]);
    expect({ code: lint.code, output: lint.code === 0 ? "" : lint.output }).toEqual({ code: 0, output: "" });
    const types = await sh(["bun", "run", "typecheck"]);
    expect({ code: types.code, output: types.code === 0 ? "" : types.output }).toEqual({ code: 0, output: "" });
  }, 300_000);

  it("with jsx react-jsx and DOM in lib", async () => {
    const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: { lib: string[]; jsx?: string } };
    tsconfig.compilerOptions.jsx = "react-jsx";
    tsconfig.compilerOptions.lib = [...tsconfig.compilerOptions.lib, "DOM"];
    put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
    const lint = await sh(["bun", "run", "lint"]);
    expect({ code: lint.code, output: lint.code === 0 ? "" : lint.output }).toEqual({ code: 0, output: "" });
    const types = await sh(["bun", "run", "typecheck"]);
    expect({ code: types.code, output: types.code === 0 ? "" : types.output }).toEqual({ code: 0, output: "" });
  }, 300_000);
});

describe("a file Then on a directory fails by assertion, not by an error (FR163)", () => {
  it("both file contains Thens fail at the Then when the path is a directory", async () => {
    mkdirSync(join(folder, "src"), { recursive: true });
    const feature = featureOf([
      { name: "directory contains", steps: [GIVEN, LOOK, 'Then the file "src" contains "x"'], fail: () => {}, pass: () => {} },
      { name: "directory does not contain", steps: [GIVEN, LOOK, 'Then the file "src" does not contain "x"'], fail: () => {}, pass: () => {} },
    ]);
    expect(await gate(feature)).toEqual({ ok: true });
  }, 180_000);
});
