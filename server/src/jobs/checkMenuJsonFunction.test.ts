import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR165 / AC163 (c), (d), (e): the JSON-file steps and the function-call steps over a kit project.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};
const drop = (path: string): void => rmSync(join(folder, path), { recursive: true, force: true });

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-json-fn-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "json-fn-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  const feature = `Feature: json and functions\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;
  put("features/job.feature", feature);
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const TSCONFIG_THENS = [
  'Then the JSON file "tsconfig.json" has the key "compilerOptions.jsx"',
  'Then the JSON file "tsconfig.json" has "compilerOptions.jsx" set to "react-jsx"',
  'Then the JSON file "tsconfig.json" has "compilerOptions.lib" including "DOM"',
  'Then the JSON file "package.json" has the key "scripts.build"',
];
const tsconfig = (options: Record<string, unknown>): void => put("tsconfig.json", JSON.stringify({ compilerOptions: options }, null, 2));
const manifest = (scripts: Record<string, string>): void => put("package.json", JSON.stringify({ name: "json-fn-demo", scripts }, null, 2));

describe("JSON file steps (FR165, AC163 (c))", () => {
  it("fail by assertion before the value is there, and pass after", async () => {
    tsconfig({ jsx: "preserve", lib: ["ES2022"] });
    manifest({ test: "bun test" });
    const before = await cucumber(TSCONFIG_THENS.map((then, i) => ({ name: `json ${i}`, steps: [then] })));
    expect(before.output).toContain("4 scenarios (1 passed, 3 failed)");
    expect(before.output).toContain("AssertionError");
    expect(before.output).toContain('has no value at "scripts.build"');
    expect(before.output).toContain('the value there is "preserve"');
    expect(before.output).toContain("the list does not hold it");
    tsconfig({ jsx: "react-jsx", lib: ["ES2022", "DOM"] });
    manifest({ build: "vite build" });
    const after = await cucumber(TSCONFIG_THENS.map((then, i) => ({ name: `json ${i}`, steps: [then] })));
    expect(after.output).toContain("4 scenarios (4 passed)");
    expect(after.code).toBe(0);
  }, 180_000);

  it("fails by assertion for a missing file, a directory, and a value that is not a list", async () => {
    drop("nothing.json");
    const r = await cucumber([
      { name: "missing", steps: ['Then the JSON file "nothing.json" has the key "a"'] },
      { name: "directory", steps: ['Then the JSON file "features" has the key "a"'] },
      { name: "not a list", steps: ['Then the JSON file "tsconfig.json" has "compilerOptions.jsx" including "react-jsx"'] },
    ]);
    expect(r.output).toContain("3 scenarios (3 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain("found no such file");
    expect(r.output).toContain("is a directory");
    expect(r.output).toContain("is not a list");
  }, 180_000);

  it("fails by assertion saying a file with comments is not plain JSON", async () => {
    put("tsconfig.json", '{\n  // a comment\n  "compilerOptions": { "jsx": "react-jsx" }\n}\n');
    const r = await cucumber([{ name: "comments", steps: ['Then the JSON file "tsconfig.json" has the key "compilerOptions.jsx"'] }]);
    expect(r.output).toContain("1 scenario (1 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain("is not plain JSON");
  }, 180_000);
});

describe("function steps (FR165, AC163 (d), (e))", () => {
  const SLUG = 'When I call the function "slugify" in "src/slugify.ts" with "Hello World"';
  const ITEMS = 'When I call the function "loadItems" in "src/items.ts" with no arguments';
  const BOOM = 'When I call the function "fail" in "src/boom.ts" with "empty name"';

  const writeAll = (): void => {
    put("src/slugify.ts", "export function slugify(text: string): string {\n  return text.toLowerCase().replace(/ +/g, \"-\");\n}\n");
    put("src/items.ts", "export async function loadItems(): Promise<string[]> {\n  return [\"apple\", \"pear\"];\n}\n");
    put("src/boom.ts", "export function fail(name: string): string {\n  throw new Error(`rejected: ${name}`);\n}\nexport const notFn = 3;\n");
  };

  it("fail by assertion naming the error before the file exists, and pass after", async () => {
    drop("src/slugify.ts");
    drop("src/items.ts");
    drop("src/boom.ts");
    const before = await cucumber([
      { name: "sync", steps: [SLUG, 'Then the result is "hello-world"'] },
      { name: "async", steps: [ITEMS, 'Then the result contains "apple"'] },
      { name: "throws", steps: [BOOM, 'Then the call failed with a message containing "empty name"'] },
    ]);
    expect(before.output).toContain("3 scenarios (3 failed)");
    expect(before.output).toContain("AssertionError");
    expect(before.output).toContain('no such file "src/slugify.ts"');
    expect(before.output).toContain('no such file "src/boom.ts"');
    writeAll();
    const after = await cucumber([
      { name: "sync", steps: [SLUG, 'Then the result is "hello-world"', 'Then the result contains "world"'] },
      { name: "async", steps: [ITEMS, 'Then the result contains "apple"', 'Then the result is "[\\"apple\\",\\"pear\\"]"'] },
      { name: "throws", steps: [BOOM, 'Then the call failed with a message containing "empty name"'] },
    ]);
    expect(after.output).toContain("3 scenarios (3 passed)");
    expect(after.code).toBe(0);
  }, 180_000);

  it("a result Then fails by assertion on a wrong result, and when the call threw", async () => {
    writeAll();
    const r = await cucumber([
      { name: "wrong is", steps: [SLUG, 'Then the result is "nope"'] },
      { name: "wrong contains", steps: [SLUG, 'Then the result contains "nope"'] },
      { name: "threw", steps: [BOOM, 'Then the result is "x"'] },
      { name: "wrong message", steps: [BOOM, 'Then the call failed with a message containing "other"'] },
    ]);
    expect(r.output).toContain("4 scenarios (4 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain('the result is "hello-world"');
    expect(r.output).toContain("the call threw an error (rejected: empty name)");
    expect(r.output).toContain('the error message is "rejected: empty name"');
  }, 180_000);

  it("names a missing export, a non-function export, nothing called, and a call that did not fail", async () => {
    writeAll();
    const r = await cucumber([
      { name: "no export", steps: ['When I call the function "nothing" in "src/slugify.ts" with "x"', 'Then the result is "x"'] },
      { name: "not a function", steps: ['When I call the function "notFn" in "src/boom.ts" with no arguments', 'Then the result is "3"'] },
      { name: "nothing called", steps: ['Then the result is "x"'] },
      { name: "nothing called failed", steps: ['Then the call failed with a message containing "x"'] },
      { name: "succeeded", steps: [SLUG, 'Then the call failed with a message containing "x"'] },
      { name: "no export failed", steps: ['When I call the function "nothing" in "src/slugify.ts" with "x"', 'Then the call failed with a message containing "x"'] },
    ]);
    expect(r.output).toContain("6 scenarios (6 failed)");
    expect(r.output).toContain("AssertionError");
    expect(r.output).toContain('has no such export "nothing"');
    expect(r.output).toContain("is not a function");
    expect(r.output).toContain("no function was called before this step");
    expect(r.output).toContain("the call succeeded and did not fail");
  }, 180_000);
});
