import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR262 (1), (2), (5) / AC261: a page opened with `I open the page` in a React project runs under React's act and the page steps read the live page.
let root = "";
let reactFolder = "";
let plainFolder = "";
const modules = join(import.meta.dir, "..", "..", "node_modules");
const put = (folder: string, path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const INDEX = `<!doctype html>
<html>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
`;
const MAIN = `import { useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [value, setValue] = useState("");
  const [items, setItems] = useState<string[]>([]);
  return (
    <div>
      <input value={value} onChange={(e) => setValue(e.target.value)} />
      <button type="button" onClick={() => { setItems([...items, value]); setValue(""); }}>Add</button>
      <ul>
        {items.map((item, index) => (
          <li key={index}>
            <span>{item}</span>
            <button type="button" onClick={() => setItems(items.filter((_, i) => i !== index))}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;
const PLAIN_INDEX = `<body><p id="out">idle</p><input type="text" /><button type="button">Go</button><script type="module" src="./plain.ts"></script></body>`;
const PLAIN_MAIN = `const out = document.querySelector("#out") as HTMLElement;
const input = document.querySelector("input") as HTMLInputElement;
document.querySelector("button")!.addEventListener("click", () => { out.textContent = "clicked " + input.value; });
`;

async function makeProject(name: string, withReact: boolean): Promise<string> {
  const configFile = join(root, `${name}.json`);
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, name), projects: [] }));
  const project = await createProject(configFile, { name, language: "typescript" });
  const folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(folder, MENU_STEP_FILE, content);
  const names = withReact ? ["react", "react-dom", "happy-dom"] : ["happy-dom"];
  for (const n of names) symlinkSync(join(modules, n), join(folder, "node_modules", n));
  mkdirSync(join(folder, "node_modules", "@happy-dom"), { recursive: true });
  symlinkSync(join(modules, "@happy-dom", "global-registrator"), join(folder, "node_modules", "@happy-dom", "global-registrator"));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put(folder, "tsconfig.json", JSON.stringify(tsconfig, null, 2));
  return folder;
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-react-page-"));
  reactFolder = await makeProject("react-page-demo", true);
  put(reactFolder, "src/index.html", INDEX);
  put(reactFolder, "src/main.tsx", MAIN);
  plainFolder = await makeProject("plain-page-demo", false);
  put(plainFolder, "src/index.html", PLAIN_INDEX);
  put(plainFolder, "src/plain.ts", PLAIN_MAIN);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function cucumber(folder: string, steps: string[]): Promise<{ code: number; output: string }> {
  put(folder, "features/job.feature", `Feature: page\n\n  Scenario: page\n${steps.map((x) => `    ${x}`).join("\n")}\n`);
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("a React page opened with `I open the page` (FR262)", () => {
  it("sees typing and clicking: the added item shows and has a Delete button", async () => {
    const r = await cucumber(reactFolder, [
      'When I open the page "src/index.html"',
      'And I type "Buy milk" into "input"',
      'And I click the button with the text "Add"',
      'Then the page contains the text "Buy milk"',
      'And the page has an element "button" with the text "Delete"',
    ]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("still works for a plain page in a project with no React", async () => {
    const r = await cucumber(plainFolder, [
      'When I open the page "src/index.html"',
      'And I type "now" into "input"',
      'And I click the button with the text "Go"',
      'Then the page contains the text "clicked now"',
    ]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);
});
