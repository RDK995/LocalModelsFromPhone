import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR187 (1), (3) / AC186 (a): the attribute step understands HTML boolean attributes, over a fixture React project.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

// React renders a bare `disabled` (or disabled={true}) as disabled="" in the page.
const DISABLED = `export default function Disabled() {
  return (
    <main>
      <button type="submit" disabled>Go</button>
    </main>
  );
}
`;

const ENABLED = `export default function Enabled() {
  return (
    <main>
      <button type="submit">Go</button>
    </main>
  );
}
`;

// React cannot write a literal disabled="false" (a truthy string renders as disabled=""), so this one is plain markup read as a file.
const PLAIN = `<!doctype html>
<html>
  <body>
    <button type="submit" disabled="false">Go</button>
  </body>
</html>
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-boolean-attr-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "boolean-attr-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const name of ["react", "react-dom"]) symlinkSync(join(import.meta.dir, "..", "..", "node_modules", name), join(folder, "node_modules", name));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/Disabled.tsx", DISABLED);
  put("src/Enabled.tsx", ENABLED);
  put("src/plain.html", PLAIN);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: boolean attributes\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const RENDER_DISABLED = 'When I render the component in "src/Disabled.tsx"';
const RENDER_ENABLED = 'When I render the component in "src/Enabled.tsx"';
const READ_PLAIN = 'When I read the page "src/plain.html"';
const attr = (name: string, value: string): string => `Then the page has an element "button" with the attribute "${name}" set to "${value}"`;
const attrOn = (tag: string, name: string, value: string): string => `Then the page has an element "${tag}" with the attribute "${name}" set to "${value}"`;

describe("the attribute step on HTML boolean attributes (FR187 (1))", () => {
  it("passes a present boolean attribute for true, its name, empty and case variants, and an absent one for false", async () => {
    const r = await cucumber([
      { name: "true", steps: [RENDER_DISABLED, attr("disabled", "true")] },
      { name: "name", steps: [RENDER_DISABLED, attr("disabled", "disabled")] },
      { name: "empty", steps: [RENDER_DISABLED, attr("disabled", "")] },
      { name: "upper", steps: [RENDER_DISABLED, attr("disabled", "TRUE")] },
      { name: "mixed", steps: [RENDER_DISABLED, attr("Disabled", "Disabled")] },
      { name: "absent false", steps: [RENDER_ENABLED, attr("disabled", "false")] },
      { name: "absent FALSE", steps: [RENDER_ENABLED, attr("disabled", "FALSE")] },
      { name: "plain page disabled=\"false\" is present (true passes)", steps: [READ_PLAIN, attr("disabled", "true")] },
      { name: "exact", steps: [RENDER_ENABLED, attr("type", "submit")] },
    ]);
    expect(r.output).toContain("9 scenarios (9 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails the wrong boolean forms and a non-boolean value that is not exact, naming the step text and the found values", async () => {
    const failing: [string, string, string][] = [
      [RENDER_DISABLED, attr("disabled", "false"), 'a "button" element has it (found: [""])'],
      [RENDER_ENABLED, attr("disabled", "true"), 'no "button" element has it (found: [null])'],
      [RENDER_ENABLED, attr("disabled", "disabled"), 'no "button" element has it (found: [null])'],
      [RENDER_ENABLED, attr("disabled", ""), 'no "button" element has it (found: [null])'],
      [RENDER_ENABLED, attr("type", "true"), 'no "button" element has it (found: ["submit"])'],
      [READ_PLAIN, attr("disabled", "false"), 'a "button" element has it (found: ["false"])'],
      [RENDER_DISABLED, attr("disabled", "FALSE"), 'a "button" element has it (found: [""])'],
      [RENDER_DISABLED, attr("disabled", "yes"), 'no "button" element has it (found: [""])'],
      [RENDER_DISABLED, attrOn("select", "disabled", "true"), 'the page has no "select" element'],
      [RENDER_DISABLED, attrOn("select", "disabled", "false"), 'the page has no "select" element'],
    ];
    const r = await cucumber(failing.map(([render, then], i) => ({ name: `wrong ${i}`, steps: [render, then] })));
    expect(r.output).toContain("10 scenarios (10 failed)");
    expect(r.code).not.toBe(0);
    for (const [, then, message] of failing) {
      const stepText = then.replace(/^Then /, "");
      expect(r.output).toContain(stepText);
      expect(r.output).toContain(message);
    }
    expect(r.output).toContain("found:");
  }, 180_000);
});
