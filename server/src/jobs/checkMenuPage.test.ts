import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR165 / AC163 (a), (b): the render, read-page and page steps over a fixture React project.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};
const drop = (path: string): void => rmSync(join(folder, path), { recursive: true, force: true });

const APP = `export function Greeting() {
  return <p>Hello there</p>;
}

export default function App() {
  return (
    <main>
      <header>Greeter</header>
      <input type="text" name="who" />
      <button type="submit">Say &amp; go</button>
    </main>
  );
}
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-page-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "page-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const name of ["react", "react-dom"]) symlinkSync(join(import.meta.dir, "..", "..", "node_modules", name), join(folder, "node_modules", name));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/App.tsx", APP);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: pages\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const RENDER = 'When I render the component in "src/App.tsx"';
const THENS = [
  'Then the page has an element "header"',
  'Then the page has an element "header" with the text "Greeter"',
  'Then the page has an element "input" with the attribute "type" set to "text"',
  'Then the page has an element "button" with the attribute "type" set to "submit"',
  'Then the page has an element "button" with the text "Say & go"',
  'Then the page contains the text "Greeter"',
];

describe("rendering a React component (FR165)", () => {
  it("passes every page Then over the default export and over a named export", async () => {
    const r = await cucumber([
      { name: "default", steps: [RENDER, ...THENS] },
      { name: "named", steps: ['When I render the component "Greeting" in "src/App.tsx"', 'Then the page has an element "p" with the text "Hello there"'] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails a wrong element, text or attribute at the Then by assertion", async () => {
    const r = await cucumber(
      [
        'Then the page has an element "footer"',
        'Then the page has an element "header" with the text "Nope"',
        'Then the page has an element "input" with the attribute "type" set to "password"',
        'Then the page contains the text "Absent"',
      ].map((then, i) => ({ name: `wrong ${i}`, steps: [RENDER, then] }))
    );
    expect(r.output).toContain("4 scenarios (4 failed)");
    expect(r.output).toContain("12 steps (8 passed, 4 failed)");
  }, 180_000);

  it("renders a component that imports a .css file", async () => {
    put("src/Styled.tsx", 'import "./App.css";\nexport default function Styled() {\n  return <section className="box">Styled text</section>;\n}\n');
    put("src/App.css", ".box { color: red; }\n");
    const r = await cucumber([{ name: "css", steps: ['When I render the component in "src/Styled.tsx"', 'Then the page has an element "section" with the attribute "class" set to "box"'] }]);
    expect(r.output).toContain("1 scenario (1 passed)");
  }, 180_000);
});

describe("page Thens fail by assertion naming the recorded error (FR165 (b))", () => {
  const fails = async (when: string[], error: string, then = 'Then the page has an element "header"'): Promise<void> => {
    const r = await cucumber([{ name: "broken", steps: [...when, then] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("3 steps (2 passed, 1 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain(error);
  };

  it("before the file exists", async () => {
    await fails(['When I render the component in "src/Missing.tsx"'], "src/Missing.tsx");
  }, 180_000);

  it("with a missing export", async () => {
    await fails(['When I render the component "Nothing" in "src/App.tsx"'], 'has no export named "Nothing"');
  }, 180_000);

  it("with react-dom missing from the project", async () => {
    const link = join(folder, "node_modules", "react-dom");
    const saved = join(folder, "node_modules", "react-dom-saved");
    rmSync(saved, { recursive: true, force: true });
    symlinkSync(join(import.meta.dir, "..", "..", "node_modules", "react-dom"), saved);
    drop("node_modules/react-dom");
    try {
      await fails([RENDER], "not installed");
    } finally {
      symlinkSync(join(import.meta.dir, "..", "..", "node_modules", "react-dom"), link);
      drop("node_modules/react-dom-saved");
    }
    expect(existsSync(link)).toBe(true);
  }, 180_000);

  it("with nothing rendered or read", async () => {
    const r = await cucumber([{ name: "nothing", steps: ['Then the page has an element "header"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain("no component was rendered and no page was read");
  }, 180_000);
});

describe("reading a page file (FR165)", () => {
  const ID = 'Then the page has an element "div" with the attribute "id" set to "root"';
  it("passes over <div id=\"root\"></div>, and fails by assertion before the file exists", async () => {
    drop("index.html");
    const before = await cucumber([{ name: "index", steps: ['When I read the page "index.html"', ID] }]);
    expect(before.output).toContain("1 scenario (1 failed)");
    expect(before.output).toContain("AssertionError");
    expect(before.output).toContain("no such file");
    put("index.html", '<!doctype html><body><div id="root"></div></body>\n');
    const r = await cucumber([{ name: "index", steps: ['When I read the page "index.html"', ID, 'Then the page has an element "div"'] }]);
    expect(r.output).toContain("1 scenario (1 passed)");
  }, 300_000);
});
