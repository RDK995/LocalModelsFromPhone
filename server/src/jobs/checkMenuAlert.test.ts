import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";
import { isMenuInteractionScenario, usesInteractionSteps } from "./interactionDeps";

// FR258 (1), (3) / AC257: the menu can check a browser pop-up (window.alert, confirm or prompt), kept per scenario.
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
    <form onSubmit={(e) => { e.preventDefault(); window.alert(value); }}>
      <input type="text" value={value} onChange={(e) => setValue(e.target.value)} />
      <button type="submit">Go</button>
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

const ASKING = `export default function Asking() {
  return (
    <button
      type="button"
      onClick={() => {
        window.confirm("Sure?");
        window.prompt("Name?", "Ada");
      }}
    >
      Ask
    </button>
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
  put("src/Asking.tsx", ASKING);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: alert\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const FLOW = ['When I open the component in "src/Screen.tsx"', 'When I type "Hello World" into "input[type=text]"', 'When I click "button[type=submit]"'];

describe("checking a browser pop-up (FR258)", () => {
  it("passes when the pop-up showed the text", async () => {
    const r = await cucumber([{ name: "shown", steps: [...FLOW, 'Then an alert popped up with the text "Hello World"'] }]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails, listing the pop-ups shown, when the text differs", async () => {
    const r = await cucumber([{ name: "other", steps: [...FLOW, 'Then an alert popped up with the text "Goodbye"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("Hello World");
    expect(r.code).not.toBe(0);
  }, 180_000);

  it("fails 'no alert popped up' when one was shown", async () => {
    const r = await cucumber([{ name: "unexpected", steps: [...FLOW, "Then no alert popped up"] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("Hello World");
    expect(r.code).not.toBe(0);
  }, 180_000);

  it("passes 'no alert popped up' on a silent component and fails the text step saying no alert was shown", async () => {
    const ok = await cucumber([{ name: "quiet", steps: ['When I open the component in "src/Silent.tsx"', 'When I click the button with the text "Nothing"', "Then no alert popped up"] }]);
    expect(ok.output).toContain("1 scenario (1 passed)");
    const bad = await cucumber([{ name: "quiet text", steps: ['When I open the component in "src/Silent.tsx"', 'Then an alert popped up with the text "Hello"'] }]);
    expect(bad.output).toContain("1 scenario (1 failed)");
    expect(bad.output).toContain("no alert was shown");
    expect(bad.code).not.toBe(0);
  }, 180_000);

  it("records confirm and prompt messages too", async () => {
    const r = await cucumber([
      { name: "asks", steps: ['When I open the component in "src/Asking.tsx"', 'When I click the button with the text "Ask"', 'Then an alert popped up with the text "Sure?"', 'Then an alert popped up with the text "Name?"'] },
    ]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("collapses spaces in the shown text and the expected text", async () => {
    const r = await cucumber([
      {
        name: "spaces",
        steps: ['When I open the component in "src/Screen.tsx"', 'When I type "Hello    World" into "input[type=text]"', 'When I click "button[type=submit]"', 'Then an alert popped up with the text "Hello World"'],
      },
    ]);
    expect(r.output).toContain("1 scenario (1 passed)");
  }, 180_000);

  it("keeps the record when the page is opened again, and starts the next scenario with none", async () => {
    const r = await cucumber([
      { name: "reopen", steps: [...FLOW, 'When I open the component in "src/Silent.tsx"', 'Then an alert popped up with the text "Hello World"'] },
      { name: "fresh", steps: ['When I open the component in "src/Silent.tsx"', "Then no alert popped up"] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);
});

describe("the menu entries (FR258 (1))", () => {
  it("ends with the two pop-up entries, each defined once in the step file", () => {
    const last = TYPESCRIPT_MENU.slice(-2);
    expect(last.map((e) => [e.keyword, e.phrase, e.blanks])).toEqual([
      ["Then", "an alert popped up with the text {string}", ["text"]],
      ["Then", "no alert popped up", []],
    ]);
    const content = menuStepFileContent("typescript") ?? "";
    expect(content.split('Then("an alert popped up with the text {string}"').length - 1).toBe(1);
    expect(content.split('Then("no alert popped up"').length - 1).toBe(1);
  });

  it("still counts a check of open, type, click and a pop-up text as browser-free menu work", () => {
    const feature = `Feature: F\n  Scenario: S\n    When I open the component in "src/Screen.tsx"\n    And I type "Hello World" into "input"\n    And I click "button"\n    Then an alert popped up with the text "Hello World"\n`;
    expect(usesInteractionSteps(feature)).toBe(true);
    const menuPhrases = new Set(TYPESCRIPT_MENU.map((e) => e.phrase));
    const step = (phrase: string, ...args: string[]) => ({ phrase, args });
    expect(
      isMenuInteractionScenario(
        {
          given: [],
          when: [step("I open the component in {string}", "src/Screen.tsx"), step("I type {string} into {string}", "Hello World", "input"), step("I click {string}", "button")],
          then: [step("an alert popped up with the text {string}", "Hello World")],
        },
        menuPhrases,
      ),
    ).toBe(true);
  });
});
