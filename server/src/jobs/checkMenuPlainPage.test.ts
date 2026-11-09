import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { MENU_STEP_FILE, menuStepFileContent } from "./checkMenu";
import { createProject } from "./createProject";

// FR172 (1), (3) / AC171 (b): open a plain HTML page in the simulated page, run its module scripts, check an element's text.
let root = "";
let folder = "";
const put = (path: string, content: string): void => {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), content);
};

const INDEX = `<!doctype html>
<html>
  <head><title>Echo</title><script>document.title = "inline ran";</script></head>
  <body>
    <form id="f"><input type="text" /><button type="submit">Go</button></form>
    <p id="result"></p>
    <p id="runs"></p>
    <script src="./legacy.js"></script>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
`;
const MAIN = `const form = document.querySelector("form") as HTMLFormElement;
const input = document.querySelector("input") as HTMLInputElement;
const result = document.querySelector("#result") as HTMLElement;
const g = globalThis as unknown as { __runs?: number };
g.__runs = (g.__runs ?? 0) + 1;
(document.querySelector("#runs") as HTMLElement).textContent = "runs " + g.__runs;
form.addEventListener("submit", (e) => {
  e.preventDefault();
  result.textContent = input.value;
  input.value = "";
});
`;

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "check-menu-plain-page-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "plain-page-demo", language: "typescript" });
  folder = project.folder;
  const content = menuStepFileContent("typescript");
  if (content === undefined) throw new Error("the TypeScript menu has no step file");
  put(MENU_STEP_FILE, content);
  mkdirSync(join(folder, "node_modules", "@happy-dom"), { recursive: true });
  symlinkSync(join(import.meta.dir, "..", "..", "node_modules", "happy-dom"), join(folder, "node_modules", "happy-dom"));
  symlinkSync(join(import.meta.dir, "..", "..", "node_modules", "@happy-dom", "global-registrator"), join(folder, "node_modules", "@happy-dom", "global-registrator"));
  put("src/index.html", INDEX);
  put("src/main.ts", MAIN);
  put("src/legacy.js", 'document.title = "legacy ran"; throw new Error("legacy script must not run");');
  put("src/broken.html", '<body><script type="module" src="./nothere.ts"></script></body>');
  put("src/outside.html", '<body><script type="module" src="../../outside.ts"></script></body>');
  put("src/rooted.html", '<body><form><input /></form><p id="result"></p><p id="runs"></p><script type="module" src="/src/main.ts"></script></body>');
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Scenario = { name: string; steps: string[] };
const featureOf = (scenarios: Scenario[]): string =>
  `Feature: plain page\n${scenarios.map((s) => `\n  Scenario: ${s.name}\n${s.steps.map((x) => `    ${x}`).join("\n")}\n`).join("")}`;

async function cucumber(scenarios: Scenario[]): Promise<{ code: number; output: string }> {
  put("features/job.feature", featureOf(scenarios));
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/cucumber-js", "features/job.feature"], { cwd: folder, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, output: out + err };
}

const OPEN = 'When I open the page "src/index.html"';
const fails = async (steps: string[], error: string): Promise<void> => {
  const r = await cucumber([{ name: "broken", steps }]);
  expect(r.output).toContain("1 scenario (1 failed)");
  expect(r.output).toContain("AssertionError");
  expect(r.output).toContain(error);
};

describe("opening a plain page (FR172)", () => {
  it("runs the module script: type, click submit, the element has the text and the field is cleared", async () => {
    const r = await cucumber([
      {
        name: "echo",
        steps: [OPEN, 'When I type "Ada" into "input[type=text]"', 'When I click the button with the text "Go"', 'Then the element "#result" has the text "Ada"', 'Then the field "input" has the value ""', 'Then the page has an element "form"'],
      },
    ]);
    expect(r.output).toContain("1 scenario (1 passed)");
    expect(r.code).toBe(0);
  }, 180_000);

  it("runs the module script again in every scenario and not the inline or non-module scripts", async () => {
    const r = await cucumber([
      { name: "first", steps: [OPEN, 'Then the element "#runs" has the text "runs 1"'] },
      { name: "second (the counter is on globalThis, so 2 shows the script ran again)", steps: [OPEN, 'Then the element "#runs" has the text "runs 2"', 'Then the element "#result" has the text ""'] },
      { name: "rooted src", steps: ['When I open the page "src/rooted.html"', 'Then the element "#runs" has the text "runs 3"'] },
    ]);
    expect(r.output).toContain("3 scenarios (3 passed)");
  }, 180_000);

  it("fails with a plain reason for a missing page", async () => {
    await fails(['When I open the page "src/nope.html"', 'Then the element "p" has the text "x"'], "src/nope.html");
  }, 180_000);

  it("fails with a plain reason for a directory", async () => {
    await fails(['When I open the page "src"', 'Then the element "p" has the text "x"'], "is a directory, not a file");
  }, 180_000);

  it("fails with a plain reason for a missing module script and for one outside the project", async () => {
    await fails(['When I open the page "src/broken.html"', 'Then the element "p" has the text "x"'], "nothere.ts");
    await fails(['When I open the page "src/outside.html"', 'Then the element "p" has the text "x"'], "outside");
  }, 180_000);

  it("fails the element step with nothing opened, a bad selector, no match, or the wrong text", async () => {
    await fails(['Then the element "#result" has the text "Ada"'], "nothing was opened");
    await fails([OPEN, 'Then the element "p[[" has the text "x"'], "p[[");
    await fails([OPEN, 'Then the element "textarea" has the text "x"'], "no element matching");
    await fails([OPEN, 'Then the element "#result" has the text "Ada"'], "the element holds");
  }, 180_000);
});
