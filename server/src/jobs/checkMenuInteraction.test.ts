import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR166 (3) / AC165 (a), (c): open, type and click steps in a simulated page (happy-dom) over a fixture React project with a form.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const FORM_BODY = (button: string): string => `import { useState } from "react";

export function Form() {
  const [name, setName] = useState("");
  const [thanks, setThanks] = useState("");
  return (
    <div>
      <header>Sign up</header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setThanks("Thanks, " + name);
        }}
      >
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        ${button}
      </form>
      <p>{thanks}</p>
    </div>
  );
}

export default Form;
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-interaction-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "interaction-demo", language: "typescript" });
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
  put("src/Form.tsx", FORM_BODY('<button type="submit">Submit</button>'));
  put("src/App.tsx", FORM_BODY('<button type="submit">Submit</button>'));
  put("src/Dead.tsx", FORM_BODY("<button type=\"button\">Submit</button>"));
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: interaction\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const TEXT = 'input[type=text]';
const THANKS = 'Then the page contains the text "Thanks, Ada"';

describe("typing and clicking in an opened component (FR166 (3))", () => {
  it("passes open, type, click on the default export and on a named export", async () => {
    const r = await cucumber([
      {
        name: "default",
        steps: [
          'When I open the component in "src/App.tsx"',
          'Then the page has an element "header"',
          `When I type "Ada" into "${TEXT}"`,
          'When I click the button with the text "Submit"',
          THANKS,
          `Then the field "${TEXT}" has the value "Ada"`,
          'Then the page has an element "p" with the text "Thanks, Ada"',
        ],
      },
      {
        name: "named",
        steps: [
          'When I open the component "Form" in "src/Form.tsx"',
          `When I type "Ada" into "${TEXT}"`,
          'When I click "button[type=submit]"',
          THANKS,
          `Then the field "${TEXT}" has the value "Ada"`,
        ],
      },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("leaves no simulated page behind after a scenario", async () => {
    const r = await cucumber([
      { name: "opens", steps: ['When I open the component in "src/App.tsx"', 'Then the page has an element "header"'] },
      { name: "following", steps: ['Then the page has an element "header"'] },
    ]);
    expect(r.output).toContain("2 scenarios (1 passed, 1 failed)");
    expect(r.output).toContain("no component was rendered");
  }, 180_000);

  // A probe step file that only this test adds: it records, at the end of every scenario (After hooks run after the menu's
  // per-step teardown) and when the run's process exits, whether happy-dom's globals are still registered.
  const PROBE = `import assert from "node:assert";
import { appendFileSync } from "node:fs";
import { After, Then } from "@cucumber/cucumber";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

const state = () => ({ registered: GlobalRegistrator.isRegistered, document: typeof (globalThis as { document?: unknown }).document, window: typeof (globalThis as { window?: unknown }).window });
const note = (when: string) => appendFileSync("probe.jsonl", JSON.stringify({ when, ...state() }) + "\\n");
After(({ pickle }) => note("end of " + pickle.name));
process.on("exit", () => note("exit"));
Then("the probe sees a simulated page", () => {
  assert.ok(GlobalRegistrator.isRegistered && typeof (globalThis as { document?: unknown }).document === "object", JSON.stringify(state()));
});
Then("the probe sees no simulated page", () => {
  assert.deepStrictEqual(state(), { registered: false, document: "undefined", window: "undefined" });
});
`;

  it("removes the simulated page at the end of every scenario and leaves nothing registered after the run", async () => {
    put("features/steps/probe.steps.ts", PROBE);
    rmSync(join(folder, "probe.jsonl"), { force: true });
    try {
      const r = await cucumber([
        { name: "opens", steps: ['When I open the component in "src/App.tsx"', "Then the probe sees a simulated page", 'Then the page has an element "header"'] },
        { name: "fails midway", steps: ['When I open the component in "src/App.tsx"', 'Then the page contains the text "Absent"', 'Then the page has an element "header"'] },
        { name: "following", steps: ["Then the probe sees no simulated page"] },
      ]);
      expect(r.output).toContain("3 scenarios (2 passed, 1 failed)");
      expect(r.output).toContain("the page text does not contain it");
      expect(existsSync(join(folder, "probe.jsonl"))).toBe(true);
      const notes = readFileSync(join(folder, "probe.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
      const gone = { registered: false, document: "undefined", window: "undefined" };
      expect(notes).toEqual([
        { when: "end of opens", ...gone },
        { when: "end of fails midway", ...gone },
        { when: "end of following", ...gone },
        { when: "exit", ...gone },
      ]);
    } finally {
      rmSync(join(folder, "features/steps/probe.steps.ts"), { force: true });
      rmSync(join(folder, "probe.jsonl"), { force: true });
    }
  }, 180_000);

  it("fails the Then by assertion when the button does nothing", async () => {
    const r = await cucumber([
      { name: "dead", steps: ['When I open the component in "src/Dead.tsx"', `When I type "Ada" into "${TEXT}"`, 'When I click the button with the text "Submit"', THANKS] },
    ]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain("the page text does not contain it");
  }, 180_000);

  const fails = async (steps: string[], error: string): Promise<void> => {
    const r = await cucumber([{ name: "broken", steps }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain(error);
  };

  it("names the recorded error before the file exists", async () => {
    await fails(['When I open the component in "src/Missing.tsx"', 'Then the page has an element "header"'], "src/Missing.tsx");
  }, 180_000);

  it("names the recorded error for a selector that matches nothing", async () => {
    await fails(['When I open the component in "src/App.tsx"', 'When I type "Ada" into "textarea.nope"', THANKS], "textarea.nope");
    await fails(['When I open the component in "src/App.tsx"', 'When I click "button.nope"', THANKS], "button.nope");
  }, 180_000);

  it("names the recorded error for a selector that does not parse", async () => {
    await fails(['When I open the component in "src/App.tsx"', 'When I click "input[["', THANKS], '"input[[" is not a selector that parses');
    await fails(['When I open the component in "src/App.tsx"', 'When I type "Ada" into "input[["', THANKS], "is not a valid selector");
  }, 180_000);

  it("names the recorded error for a missing export and a missing button text", async () => {
    await fails(['When I open the component "Nothing" in "src/App.tsx"', 'Then the page has an element "header"'], 'export named "Nothing"');
    await fails(['When I open the component in "src/App.tsx"', 'When I click the button with the text "Absent"', THANKS], "Absent");
  }, 180_000);

  it("fails a Then with nothing opened", async () => {
    await fails([`Then the field "${TEXT}" has the value "Ada"`], "nothing was opened");
    await fails(['When I click "button"', THANKS], "nothing was opened");
  }, 180_000);

  it("fails the field Then by assertion on a wrong value or a missing field", async () => {
    await fails(['When I open the component in "src/App.tsx"', `Then the field "${TEXT}" has the value "Ada"`], "the field holds");
    await fails(['When I open the component in "src/App.tsx"', 'Then the field "textarea" has the value "x"'], "textarea");
  }, 180_000);
});
