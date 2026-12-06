import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR245 (1), (3) / AC244: saved browser data (localStorage) is kept for a whole scenario and starts empty in the next one.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const LIST = `import { useState } from "react";

export default function List() {
  const [items, setItems] = useState<string[]>(() => JSON.parse(window.localStorage.getItem("items") ?? "[]") as string[]);
  const [draft, setDraft] = useState("");
  return (
    <div>
      <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button
        type="button"
        onClick={() => {
          const next = [...items, draft];
          window.localStorage.setItem("items", JSON.stringify(next));
          setItems(next);
          setDraft("");
        }}
      >
        Add
      </button>
      <p>{items.length === 0 ? "No saved items" : \`Saved items: \${items.length}\`}</p>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
`;

const PAGE_SCRIPT = `const seen = window.localStorage.getItem("seen");
window.localStorage.setItem("seen", "yes");
window.sessionStorage.setItem("tab", "kept");
const p = document.createElement("p");
p.textContent = (seen === null ? "First visit" : "Seen before") + " " + (window.sessionStorage.getItem("tab") === "kept" ? "session-ok" : "");
document.body.appendChild(p);
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-storage-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "storage-demo", language: "typescript" });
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
  put("src/List.tsx", LIST);
  put("src/index.html", '<!doctype html><html><head></head><body><script type="module" src="./main.js"></script></body></html>\n');
  put("src/main.js", PAGE_SCRIPT);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: storage\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("saved browser data lives for the whole scenario (FR245 (1))", () => {
  it("keeps a component's saved list when it is opened again, and starts the next scenario empty", async () => {
    const r = await cucumber([
      {
        name: "reopen",
        steps: [
          'When I open the component in "src/List.tsx"',
          'When I type "Persistent item" into "input[type=text]"',
          'When I click the button with the text "Add"',
          'When I open the component in "src/List.tsx"',
          'Then the page contains the text "Persistent item"',
          'Then the page contains the text "Saved items: 1"',
        ],
      },
      { name: "fresh", steps: ['When I open the component in "src/List.tsx"', 'Then the page contains the text "No saved items"'] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("starts the next scenario with no saved data", async () => {
    const r = await cucumber([
      {
        name: "save",
        steps: ['When I open the component in "src/List.tsx"', 'When I type "Persistent item" into "input[type=text]"', 'When I click the button with the text "Add"', 'Then the page contains the text "Saved items: 1"'],
      },
      { name: "empty", steps: ['When I open the component in "src/List.tsx"', 'Then the page contains the text "No saved items"'] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("keeps saved data through opening a page twice, and starts the next scenario empty", async () => {
    const r = await cucumber([
      {
        name: "page reopen",
        steps: ['When I open the page "src/index.html"', 'Then the page contains the text "First visit session-ok"', 'When I open the page "src/index.html"', 'Then the page contains the text "Seen before session-ok"'],
      },
      { name: "page fresh", steps: ['When I open the page "src/index.html"', 'Then the page contains the text "First visit session-ok"'] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);
});

describe("the three open entries explain the kept saved data (FR245 (3))", () => {
  const SENTENCE = "Saved browser data from an earlier open in the same scenario is kept";
  const entries = TYPESCRIPT_MENU.filter((e) => ["I open the component in {string}", "I open the component {string} in {string}", "I open the page {string}"].includes(e.phrase));
  it("adds one sentence to each meaning and keeps the phrases", () => {
    expect(entries.map((e) => e.phrase)).toEqual(["I open the component in {string}", "I open the component {string} in {string}", "I open the page {string}"]);
    for (const e of entries) expect(e.meaning).toContain(SENTENCE);
  });
});
