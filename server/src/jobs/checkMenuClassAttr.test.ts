import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR235 (1), (2) / AC234: the attribute step compares a "class" attribute as a set of class names; every other attribute stays exact.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

// Plain markup read as a file, so the class attribute is exactly what is written here.
const PAGE = `<!doctype html>
<html>
  <body>
    <div class="flex min-h-screen items-center justify-center">Box</div>
    <input type="text" name="who" />
    <span data-mode="b a">Mode</span>
    <button type="submit" disabled>Go</button>
  </body>
</html>
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-class-attr-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "class-attr-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  for (const name of ["react", "react-dom"]) symlinkSync(join(import.meta.dir, "..", "..", "node_modules", name), join(folder, "node_modules", name));
  const tsconfig = JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")) as { compilerOptions: Record<string, unknown> };
  tsconfig.compilerOptions.jsx = "react-jsx";
  put("tsconfig.json", JSON.stringify(tsconfig, null, 2));
  put("src/page.html", PAGE);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: class attributes\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const READ = 'When I read the page "src/page.html"';
const attrOn = (tag: string, name: string, value: string): string => `Then the page has an element "${tag}" with the attribute "${name}" set to "${value}"`;

describe("the attribute step compares class names as a set (FR235 (1), AC234)", () => {
  it("passes the same class names in any order, with extra spaces", async () => {
    const r = await cucumber([
      { name: "same names reordered", steps: [READ, attrOn("div", "class", "min-h-screen flex items-center justify-center")] },
      { name: "extra spaces and reordered", steps: [READ, attrOn("div", "class", "  justify-center  flex min-h-screen items-center ")] },
      { name: "exact order", steps: [READ, attrOn("div", "class", "flex min-h-screen items-center justify-center")] },
    ]);
    expect(r.output).toContain("3 scenarios (3 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("fails a class value with one name missing or one name added, naming the step text and the found values", async () => {
    const failing: [string, string][] = [
      [attrOn("div", "class", "min-h-screen flex items-center"), 'no "div" element has it (found: ["flex min-h-screen items-center justify-center"])'],
      [attrOn("div", "class", "min-h-screen flex items-center justify-center p-4"), 'no "div" element has it (found: ["flex min-h-screen items-center justify-center"])'],
    ];
    const r = await cucumber(failing.map(([then], i) => ({ name: `class wrong ${i}`, steps: [READ, then] })));
    expect(r.output).toContain("2 scenarios (2 failed)");
    expect(r.code).not.toBe(0);
    for (const [then, message] of failing) {
      expect(r.output).toContain(then.replace(/^Then /, ""));
      expect(r.output).toContain(message);
    }
  }, 180_000);

  it("keeps the exact match for other attributes, so a reordered or near value fails and the exact value passes", async () => {
    const r = await cucumber([
      { name: "exact input type", steps: [READ, attrOn("input", "type", "text")] },
      { name: "type with trailing space fails", steps: [READ, attrOn("input", "type", "text ")] },
      { name: "type with leading space fails", steps: [READ, attrOn("input", "type", " text")] },
      { name: "reordered data-mode fails", steps: [READ, attrOn("span", "data-mode", "a b")] },
      { name: "exact data-mode passes", steps: [READ, attrOn("span", "data-mode", "b a")] },
      { name: "boolean disabled true passes", steps: [READ, attrOn("button", "disabled", "true")] },
    ]);
    expect(r.output).toContain("6 scenarios (3 passed, 3 failed)");
    expect(r.code).not.toBe(0);
    expect(r.output).toContain('no "input" element has it (found: ["text"])');
    expect(r.output).toContain('no "span" element has it (found: ["b a"])');
  }, 180_000);
});

describe("the menu entry explains the any-order rule for class (FR235 (2))", () => {
  it("keeps its old first sentence and says the same class names in any order count", () => {
    const e = TYPESCRIPT_MENU.find((m) => m.phrase === "the page has an element {string} with the attribute {string} set to {string}")!;
    expect(e.meaning).toContain("Some element with this tag has the attribute set to exactly this value.");
    expect(e.meaning).toContain(' For "class", the same class names in any order count.');
  });
});
