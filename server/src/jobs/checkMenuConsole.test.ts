import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";
import { isMenuInteractionScenario, usesInteractionSteps } from "./interactionDeps";

// FR259 (2) / AC258: the menu can check what the opened page logged to the console, kept per scenario.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const SCREEN = `import { useState } from "react";

export default function Screen() {
  const [value, setValue] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); console.log(value); }}>
      <input type="text" value={value} onChange={(e) => setValue(e.target.value)} />
      <button type="submit">Submit</button>
    </form>
  );
}
`;

const SILENT = `export default function Silent() {
  return (
    <div>
      <button type="button">Nothing</button>
    </div>
  );
}
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-alert-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "alert-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const name of ["react", "react-dom", "happy-dom"]) symlinkSync(join(import.meta.dir, "..", "..", "node_modules", name), join(folder, "node_modules", name));
  mkdirSync(join(folder, "node_modules", "@happy-dom"), { recursive: true });
  symlinkSync(join(import.meta.dir, "..", "..", "node_modules", "@happy-dom", "global-registrator"), join(folder, "node_modules", "@happy-dom", "global-registrator"));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/Screen.tsx", SCREEN);
  put("src/Silent.tsx", SILENT);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: console\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const FLOW = ['When I open the component in "src/Screen.tsx"', 'When I type "Test Value 123" into "input[type=text]"', 'When I click the button with the text "Submit"'];

describe("checking the console (FR259 (2))", () => {
  it("passes when the page logged the text", async () => {
    const r = await cucumber([{ name: "logged", steps: [...FLOW, 'Then the console logged "Test Value 123"'] }]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails, listing the messages logged, when the text differs", async () => {
    const r = await cucumber([{ name: "other", steps: [...FLOW, 'Then the console logged "Goodbye"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("the console messages were");
    expect(r.output).toContain("Test Value 123");
    expect(r.code).not.toBe(0);
  }, 180_000);

  it("fails saying nothing was logged on a silent component", async () => {
    const r = await cucumber([{ name: "quiet", steps: ['When I open the component in "src/Silent.tsx"', 'Then the console logged "Hello"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("nothing was logged");
    expect(r.code).not.toBe(0);
  }, 180_000);

  it("starts the next scenario with an empty record", async () => {
    const r = await cucumber([
      { name: "first", steps: [...FLOW, 'Then the console logged "Test Value 123"'] },
      { name: "second", steps: ['When I open the component in "src/Silent.tsx"', 'Then the console logged "Test Value 123"'] },
    ]);
    expect(r.output).toContain("2 scenarios (1 passed, 1 failed)");
    expect(r.output).toContain("nothing was logged");
  }, 180_000);

  it("still passes the call on to the real console, once, even after the page is opened twice", async () => {
    const r = await cucumber([{ name: "real", steps: [...FLOW, 'When I open the component in "src/Screen.tsx"', 'Then the console logged "Test Value 123"'] }]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.output).toContain("Test Value 123");
  }, 180_000);

  it("does not double-record when the page is opened again", async () => {
    const r = await cucumber([{ name: "twice", steps: [...FLOW, 'When I open the component in "src/Screen.tsx"', 'When I type "Again" into "input[type=text]"', 'When I click the button with the text "Submit"', 'Then the console logged "Again"', 'Then the console logged "Hello"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain('the console messages were ["Test Value 123","Again"]');
  }, 180_000);
});

describe("the menu entry (FR259 (2))", () => {
  it("sits just before the two pop-up entries, which stay last, and the step file defines it once", () => {
    const third = TYPESCRIPT_MENU[TYPESCRIPT_MENU.length - 3];
    expect([third?.keyword, third?.phrase, third?.blanks]).toEqual(["Then", "the console logged {string}", ["text"]]);
    expect(TYPESCRIPT_MENU[TYPESCRIPT_MENU.length - 2]?.phrase).toBe("an alert popped up with the text {string}");
    expect(TYPESCRIPT_MENU[TYPESCRIPT_MENU.length - 1]?.phrase).toBe("no alert popped up");
    const content = menuStepFileContent("typescript") ?? "";
    expect(content.split('Then("the console logged {string}"').length - 1).toBe(1);
  });

  it("counts a check of open, type, click and a console text as browser-free menu work", () => {
    const feature = `Feature: F\n  Scenario: S\n    When I open the component in "src/Screen.tsx"\n    And I type "Hello World" into "input"\n    And I click "button"\n    Then the console logged "Hello World"\n`;
    expect(usesInteractionSteps(feature)).toBe(true);
    const menuPhrases = new Set(TYPESCRIPT_MENU.map((e) => e.phrase));
    const step = (phrase: string, ...args: string[]) => ({ phrase, args });
    expect(
      isMenuInteractionScenario(
        {
          given: [],
          when: [step("I open the component in {string}", "src/Screen.tsx"), step("I type {string} into {string}", "Hello World", "input"), step("I click {string}", "button")],
          then: [step("the console logged {string}", "Hello World")],
        },
        menuPhrases,
      ),
    ).toBe(true);
  });
});
