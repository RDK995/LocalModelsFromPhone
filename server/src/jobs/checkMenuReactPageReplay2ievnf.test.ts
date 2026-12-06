import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";
import { renderFeature, type Proposal } from "./scenarios";

// FR262 (5) / AC261 / M63zzzzzzz-AC4: replay of run 2026-11-20T23-55-15-068Z-2ievnf job 2 (8c8306ea) under the fixed step file.
// The locked scenario comes from the committed plan-reply fixture; the feature text is rendered by the server's own renderFeature.
let root = "";
let folder = "";
const modules = join(import.meta.dir, "..", "..", "node_modules");
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const FIXTURE = join(import.meta.dir, "..", "..", "fixtures", "plan-replies", "replies", "2026-11-20T23-55-15-068Z-2ievnf__8c8306ea__plan-1.json");

// The job's task files (red-tests fixture t0-a4): src/App.tsx, src/index.html, package.json.
const INDEX = `<!doctype html>
<html>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
`;
const MAIN = `import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;
const APP = `import { useState } from "react";

export function App() {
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
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-replay-2ievnf-"));
  const configFile = join(root, "replay-2ievnf.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "replay-2ievnf"), projects: [] }));
  const project = await createProject(configFile, { name: "replay-2ievnf", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const n of ["react", "react-dom", "happy-dom"]) symlinkSync(join(modules, n), join(folder, "node_modules", n));
  mkdirSync(join(folder, "node_modules", "@happy-dom"), { recursive: true });
  symlinkSync(join(modules, "@happy-dom", "global-registrator"), join(folder, "node_modules", "@happy-dom", "global-registrator"));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/index.html", INDEX);
  put("src/main.tsx", MAIN);
  put("src/App.tsx", APP);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** The locked scenario as the server writes it: approved_scenarios[0] rendered by renderFeature into a one-scenario feature. */
function lockedFeatureText(): string {
  const fixture = JSON.parse(readFileSync(FIXTURE, "utf8")) as { context: { approved_scenarios: Proposal["scenarios"] } };
  const scenario = fixture.context.approved_scenarios[0];
  if (scenario === undefined) throw new Error("the fixture has no approved scenario");
  return renderFeature({ feature: "TODO list", scenarios: [scenario] });
}

async function cucumber(text: string): Promise<{ code: number; output: string }> {
  put("features/job.feature", text);
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("job 2 of run 2026-11-20T23-55-15-068Z-2ievnf replayed under the fixed step file (FR262 (5))", () => {
  it("the locked scenario passes for a correct React list app", async () => {
    const text = lockedFeatureText();
    expect(text).toContain('Scenario: Verify adding an item to the list');
    const r = await cucumber(text);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.output).not.toContain("failed");
    expect(r.code).toBe(0);
  }, 180_000);
});
