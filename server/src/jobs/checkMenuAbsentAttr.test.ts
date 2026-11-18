import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { ABSENT_ATTR_PHRASE, MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR252 (1), (3) / AC251: the "has no element ... with the attribute" step, over a fixture React project.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const NO_PLACEHOLDER = `export default function NoPlaceholder() {
  return (
    <main>
      <input type="text" />
    </main>
  );
}
`;

const WITH_PLACEHOLDER = `export default function WithPlaceholder() {
  return (
    <main>
      <input type="text" placeholder="Type here" />
    </main>
  );
}
`;

const NO_INPUT = `export default function NoInput() {
  return (
    <main>
      <p>Hi</p>
    </main>
  );
}
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-absent-attr-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "absent-attr-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const name of ["react", "react-dom"]) symlinkSync(join(import.meta.dir, "..", "..", "node_modules", name), join(folder, "node_modules", name));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/NoPlaceholder.tsx", NO_PLACEHOLDER);
  put("src/WithPlaceholder.tsx", WITH_PLACEHOLDER);
  put("src/NoInput.tsx", NO_INPUT);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: absent attributes\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const render = (file: string): string => `When I render the component in "src/${file}"`;
const absent = (tag: string, name: string): string => `Then the page has no element "${tag}" with the attribute "${name}"`;

describe("the absence step (FR252 (1), (3))", () => {
  it("is the new last TypeScript menu entry, defined once in the step file", () => {
    const phrase = "the page has no element {string} with the attribute {string}";
    const matches = TYPESCRIPT_MENU.filter((e) => e.phrase === phrase);
    expect(matches.length).toBe(1);
    expect(TYPESCRIPT_MENU.findIndex((e) => e.phrase === phrase)).toBeGreaterThanOrEqual(14);
    expect(matches[0]?.keyword).toBe("Then");
    expect(matches[0]?.blanks).toEqual(["tag", "attribute"]);
    expect(ABSENT_ATTR_PHRASE).toBe(phrase);
    const content = menuStepFileContent("typescript") ?? "";
    expect(content.split(`Then("${phrase}"`).length - 1).toBe(1);
  });

  it("passes on an input with no placeholder, whatever the case of the attribute name", async () => {
    const r = await cucumber([
      { name: "lower", steps: [render("NoPlaceholder.tsx"), absent("input", "placeholder")] },
      { name: "upper", steps: [render("NoPlaceholder.tsx"), absent("input", "PLACEHOLDER")] },
    ]);
    expect(r.output).toContain("2 scenarios (2 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails with a plain message on an input that has a placeholder and on a page with no input", async () => {
    const failing: [string, string, string][] = [
      [render("WithPlaceholder.tsx"), absent("input", "placeholder"), 'a "input" element has it (found: ["Type here"])'],
      [render("NoInput.tsx"), absent("input", "placeholder"), 'the page has no "input" element'],
    ];
    const r = await cucumber(failing.map(([rend, then], i) => ({ name: `wrong ${i}`, steps: [rend, then] })));
    expect(r.output).toContain("2 scenarios (2 failed)");
    expect(r.code).not.toBe(0);
    for (const [, then, message] of failing) {
      expect(r.output).toContain(then.replace(/^Then /, ""));
      expect(r.output).toContain(message);
    }
  }, 180_000);
});
