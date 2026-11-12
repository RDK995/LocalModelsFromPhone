import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, checkBlank, checkMenuProposal, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR215 (2), AC214: the TypeScript "I call the function ... with {string}" step takes an empty or blank text.
const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const PHRASE = "I call the function {string} in {string} with {string}";
const proposalWith = (text: string) => ({
  feature: "Counting",
  scenarios: [
    {
      name: "Counting",
      label: "new",
      given: [{ phrase: "the project folder has a package.json", args: [] }],
      when: [{ phrase: PHRASE, args: ["wordCount", "src/wordCount.ts", text] }],
      then: [{ phrase: "the result is {string}", args: ["0"] }],
    },
  ],
});

describe("menu proposal check (FR215 (2))", () => {
  for (const text of ["", "   "]) {
    it(`accepts the call with ${JSON.stringify(text)}`, () => {
      const r = checkMenuProposal(proposalWith(text), { menu: TYPESCRIPT_MENU, library: [], commands });
      expect(r.ok).toBe(true);
    });
  }
  it("the text blank still refuses an empty value elsewhere", () => {
    expect(checkBlank("text", "", commands)).toBeDefined();
    expect(checkBlank("text", "   ", commands)).toBeDefined();
  });
});

let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-call-empty-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "call-empty-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  put("src/wordCount.ts", "export function wordCount(text: string): number {\n  return text.split(/\\s+/).filter((w) => w !== \"\").length;\n}\n");
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function cucumber(steps: string[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", `Feature: empty call\n\n  Scenario: call\n${steps.map((x) => `    ${x}`).join("\n")}\n`);
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

describe("the step runs the function with the exact text (FR215 (2))", () => {
  for (const text of ["", "   "]) {
    it(`calls wordCount with ${JSON.stringify(text)} and records 0`, async () => {
      const call = `When I call the function "wordCount" in "src/wordCount.ts" with "${text}"`;
      const good = await cucumber([call, 'Then the result is "0"']);
      expect(good.output).toContain("1 scenario (1 passed)");
      const bad = await cucumber([call, 'Then the result is "1"']);
      expect(bad.output).toContain("1 scenario (1 failed)");
    }, 180_000);
  }
});
