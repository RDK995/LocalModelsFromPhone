/**
 * FR163: the server's fixed check menu for TypeScript projects. One step definition per menu phrase (server/src/jobs/checkMenu.ts).
 * Copied into a job's working copy as features/steps/ken-menu.steps.ts. Imports only node: modules and @cucumber/cucumber; every path
 * comes from process.cwd(); no temp folder, no install, no network. A When never throws: it records what happened and a later Then
 * reports it through node:assert.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Before, Given, Then, When } from "@cucumber/cucumber";

const step = { timeout: 120000 };

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> };
type Recorded<T> = { value: T } | { error: string };
type CallRecord = { value: unknown } | { error: string } | { thrown: string };
type CommandRun = { command: string; status: number | null; stdout: string; stderr: string; error: string };

let manifest: Recorded<Manifest> | undefined;
let files: Recorded<string[]> | undefined;
let ran: CommandRun | undefined;
let page: Recorded<string> | undefined;
let call: CallRecord | undefined;

Before(() => {
  page = undefined;
  call = undefined;
  manifest = undefined;
  files = undefined;
  ran = undefined;
});

const here = (path: string): string => join(process.cwd(), path);
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function readManifest(): Recorded<Manifest> {
  try {
    const parsed: unknown = JSON.parse(readFileSync(here("package.json"), "utf8"));
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { error: "package.json is not a JSON object" };
    return { value: parsed as Manifest };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

function manifestNow(stepText: string): Manifest {
  manifest = manifest ?? readManifest();
  assert.ok("value" in manifest, `${stepText}: package.json could not be read (${"error" in manifest ? manifest.error : ""})`);
  return manifest.value;
}

/** The text of a regular file in the project folder. A missing path or a directory fails the step through node:assert, not through a read error. */
function fileTextNow(stepText: string, path: string): string {
  assert.ok(existsSync(here(path)), `${stepText}: found no such file`);
  assert.ok(statSync(here(path)).isFile(), `${stepText}: "${path}" is a directory, not a file`);
  return readFileSync(here(path), "utf8");
}

function commandNow(stepText: string): CommandRun {
  assert.ok(ran !== undefined, `${stepText}: no project command was run before this step`);
  return ran;
}

const describeRun = (run: CommandRun): string =>
  `command "${run.command}" ${run.error !== "" ? `did not run (${run.error})` : `exited with ${run.status}`}; stdout: ${JSON.stringify(run.stdout.slice(0, 500))}; stderr: ${JSON.stringify(run.stderr.slice(0, 500))}`;

Given("the project folder has a package.json", step, () => {
  assert.ok(existsSync(here("package.json")), "the project folder has a package.json: found no package.json in the project folder");
});

When("I read the project's package.json", step, () => {
  manifest = readManifest();
});

When("I look at the project files", step, () => {
  try {
    files = { value: readdirSync(process.cwd(), { recursive: true, encoding: "utf8" }).filter((f) => !/^(node_modules|\.git)(\/|$)/.test(f)) };
  } catch (error) {
    files = { error: messageOf(error) };
  }
});

When("I run the project command {string}", step, (command: string) => {
  const [program, ...args] = command.trim().split(/ +/);
  if (!program) {
    ran = { command, status: null, stdout: "", stderr: "", error: "the command is empty" };
    return;
  }
  const result = spawnSync(program, args, { cwd: process.cwd(), timeout: 120000, encoding: "utf8" });
  ran = {
    command,
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    error: result.error ? messageOf(result.error) : "",
  };
});

Then("the file {string} exists", step, (path: string) => {
  assert.ok(existsSync(here(path)), `the file "${path}" exists: found no such file in the project folder`);
});

Then("the file {string} does not exist", step, (path: string) => {
  assert.ok(!existsSync(here(path)), `the file "${path}" does not exist: found it in the project folder`);
});

Then("the file {string} contains {string}", step, (path: string, text: string) => {
  const content = fileTextNow(`the file "${path}" contains "${text}"`, path);
  assert.ok(content.includes(text), `the file "${path}" contains "${text}": the file does not contain it (first 300 characters: ${JSON.stringify(content.slice(0, 300))})`);
});

Then("the file {string} does not contain {string}", step, (path: string, text: string) => {
  const content = fileTextNow(`the file "${path}" does not contain "${text}"`, path);
  assert.ok(!content.includes(text), `the file "${path}" does not contain "${text}": the file contains it`);
});

Then("package.json lists the package {string}", step, (name: string) => {
  const m = manifestNow(`package.json lists the package "${name}"`);
  const listed = [...Object.keys(m.dependencies ?? {}), ...Object.keys(m.devDependencies ?? {})];
  assert.ok(listed.includes(name), `package.json lists the package "${name}": found these packages: ${listed.join(", ") || "none"}`);
});

Then("the package {string} is installed", step, (name: string) => {
  assert.ok(
    existsSync(here(join("node_modules", name, "package.json"))),
    `the package "${name}" is installed: found no node_modules/${name}/package.json`,
  );
});

Then("package.json has the script {string}", step, (script: string) => {
  const m = manifestNow(`package.json has the script "${script}"`);
  const names = Object.keys(m.scripts ?? {});
  assert.ok(names.includes(script), `package.json has the script "${script}": found these scripts: ${names.join(", ") || "none"}`);
});

Then("the command succeeded", step, () => {
  const run = commandNow("the command succeeded");
  assert.ok(run.error === "" && run.status === 0, `the command succeeded: ${describeRun(run)}`);
});

Then("the command failed", step, () => {
  const run = commandNow("the command failed");
  assert.ok(run.error === "" && run.status !== null && run.status !== 0, `the command failed: ${describeRun(run)}`);
});

Then("the command output contains {string}", step, (text: string) => {
  const run = commandNow(`the command output contains "${text}"`);
  assert.ok(
    run.stdout.includes(text) || run.stderr.includes(text),
    `the command output contains "${text}": ${describeRun(run)}`,
  );
});

// ---------------------------------------------------------------- pages (FR165): render a component, or read a page file

type ModuleLike = Record<string, unknown>;
type RenderFunctions = { createElement: (component: unknown) => unknown; renderToStaticMarkup: (element: unknown) => string };

/** Registers a no-op loader for style files so a component that imports "./App.css" can be drawn. Harmless when the runtime already handles them. */
function ignoreStyleImports(): void {
  const runtime = (globalThis as { Bun?: { plugin?: (plugin: unknown) => void } }).Bun;
  if (runtime?.plugin === undefined) return;
  try {
    runtime.plugin({
      name: "ken-menu-ignore-styles",
      setup(build: { onLoad: (filter: { filter: RegExp }, callback: () => unknown) => void }) {
        build.onLoad({ filter: /\.(css|scss|sass|less)$/ }, () => ({ contents: "export default {};", loader: "js" }));
      },
    });
  } catch {
    // the runtime refused a plugin; a style import will then be reported by the render itself
  }
}

async function loadFromProject(specifier: string): Promise<ModuleLike> {
  const resolved = createRequire(here("package.json")).resolve(specifier);
  return (await import(pathToFileURL(resolved).href)) as ModuleLike;
}

async function renderComponent(path: string, exportName: string): Promise<Recorded<string>> {
  try {
    if (!existsSync(here(path))) return { error: `Cannot find module "${path}" (no such file in the project folder)` };
    if (!statSync(here(path)).isFile()) return { error: `"${path}" is a directory, not a file` };
    let functions: RenderFunctions;
    try {
      const react = await loadFromProject("react");
      const server = await loadFromProject("react-dom/server");
      const createElement = (react.createElement ?? (react.default as ModuleLike | undefined)?.createElement) as RenderFunctions["createElement"] | undefined;
      const renderToStaticMarkup = (server.renderToStaticMarkup ?? (server.default as ModuleLike | undefined)?.renderToStaticMarkup) as
        | RenderFunctions["renderToStaticMarkup"]
        | undefined;
      if (typeof createElement !== "function" || typeof renderToStaticMarkup !== "function") return { error: "react or react-dom is not usable in the project folder" };
      functions = { createElement, renderToStaticMarkup };
    } catch (error) {
      return { error: `react and react-dom are not installed in the project folder (${messageOf(error)})` };
    }
    ignoreStyleImports();
    const loaded = (await import(pathToFileURL(here(path)).href)) as ModuleLike;
    const component = loaded[exportName];
    if (typeof component !== "function") return { error: `"${path}" has no ${exportName === "default" ? "default export" : `export named "${exportName}"`} that is a component function` };
    return { value: functions.renderToStaticMarkup(functions.createElement(component)) };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

function readPage(path: string): Recorded<string> {
  try {
    if (!existsSync(here(path))) return { error: `no such file "${path}" in the project folder` };
    if (!statSync(here(path)).isFile()) return { error: `"${path}" is a directory, not a file` };
    return { value: readFileSync(here(path), "utf8") };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

function pageNow(stepText: string): string {
  assert.ok(page !== undefined, `${stepText}: no component was rendered and no page was read before this step`);
  if ("error" in page) {
    assert.fail(`${stepText}: ${page.error.includes("react") ? "the component could not be rendered" : "the page could not be read or rendered"} (${page.error})`);
  }
  return page.value;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&#x27;": "'", "&lt;": "<", "&gt;": ">" };
const decode = (s: string): string => s.replace(/&(?:amp|quot|lt|gt|#39|#x27);/g, (e) => ENTITIES[e] ?? e);
const textOf = (html: string): string => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Element = { attributes: string; inner: string };

/** Every element with this tag: its opening-tag attribute text and the markup between the tags (empty for void or unclosed tags). */
function elementsOf(html: string, tag: string): Element[] {
  const found: Element[] = [];
  const open = new RegExp(`<${escapeRegex(tag)}(?=[\\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*)>`, "gi");
  const close = new RegExp(`</${escapeRegex(tag)}\\s*>`, "i");
  for (const m of html.matchAll(open)) {
    const rest = html.slice((m.index ?? 0) + m[0].length);
    const end = close.exec(rest);
    found.push({ attributes: m[1] ?? "", inner: m[0].endsWith("/>") || end === null ? "" : rest.slice(0, end.index) });
  }
  return found;
}

function attributesOf(text: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const m of text.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const name = (m[1] ?? "").toLowerCase();
    if (!result.has(name)) result.set(name, decode(m[2] ?? m[3] ?? m[4] ?? ""));
  }
  return result;
}

When("I render the component in {string}", step, async (path: string) => {
  page = await renderComponent(path, "default");
});

When("I render the component {string} in {string}", step, async (name: string, path: string) => {
  page = await renderComponent(path, name);
});

When("I read the page {string}", step, (path: string) => {
  page = readPage(path);
});

Then("the page has an element {string}", step, (tag: string) => {
  const html = pageNow(`the page has an element "${tag}"`);
  assert.ok(elementsOf(html, tag).length > 0, `the page has an element "${tag}": the page has no such element (first 300 characters: ${JSON.stringify(html.slice(0, 300))})`);
});

Then("the page has an element {string} with the text {string}", step, (tag: string, text: string) => {
  const stepText = `the page has an element "${tag}" with the text "${text}"`;
  const html = pageNow(stepText);
  const elements = elementsOf(html, tag);
  assert.ok(elements.length > 0, `${stepText}: the page has no "${tag}" element`);
  assert.ok(
    elements.some((e) => textOf(e.inner).includes(text)),
    `${stepText}: no "${tag}" element has this text (found: ${JSON.stringify(elements.map((e) => textOf(e.inner).slice(0, 100)))})`,
  );
});

Then("the page has an element {string} with the attribute {string} set to {string}", step, (tag: string, attribute: string, text: string) => {
  const stepText = `the page has an element "${tag}" with the attribute "${attribute}" set to "${text}"`;
  const html = pageNow(stepText);
  const elements = elementsOf(html, tag);
  assert.ok(elements.length > 0, `${stepText}: the page has no "${tag}" element`);
  const values = elements.map((e) => attributesOf(e.attributes).get(attribute.toLowerCase()));
  assert.ok(values.some((v) => v === text), `${stepText}: no "${tag}" element has it (found: ${JSON.stringify(values)})`);
});

Then("the page contains the text {string}", step, (text: string) => {
  const stepText = `the page contains the text "${text}"`;
  const pageText = textOf(pageNow(stepText));
  assert.ok(pageText.includes(text), `${stepText}: the page text does not contain it (first 300 characters: ${JSON.stringify(pageText.slice(0, 300))})`);
});

// ---------------------------------------------------------------- JSON files and function calls (FR165)

/** The parsed JSON of a file. A missing file, a directory, or text that is not plain JSON fails the step by assertion. */
function jsonNow(stepText: string, path: string): unknown {
  const text = fileTextNow(stepText, path);
  try {
    return JSON.parse(text);
  } catch (error) {
    return assert.fail(`${stepText}: "${path}" is not plain JSON, so it cannot be checked (${messageOf(error)})`);
  }
}

/** The value at a dotted key path; found is false when any step along the path is missing. */
function valueAt(root: unknown, keyPath: string): { found: boolean; value?: unknown } {
  let current = root;
  for (const key of keyPath.split(".")) {
    if (typeof current !== "object" || current === null || !Object.prototype.hasOwnProperty.call(current, key)) return { found: false };
    current = (current as Record<string, unknown>)[key];
  }
  return { found: true, value: current };
}

const asText = (value: unknown): string => (typeof value === "string" ? value : value === undefined ? "undefined" : (JSON.stringify(value) ?? String(value)));

function jsonValueNow(stepText: string, path: string, keyPath: string): unknown {
  const found = valueAt(jsonNow(stepText, path), keyPath);
  assert.ok(found.found, `${stepText}: "${path}" has no value at "${keyPath}"`);
  return found.value;
}

async function callFunction(name: string, path: string, args: string[]): Promise<CallRecord> {
  try {
    if (!existsSync(here(path))) return { error: `no such file "${path}" in the project folder` };
    if (!statSync(here(path)).isFile()) return { error: `"${path}" is a directory, not a file` };
    const loaded = (await import(pathToFileURL(here(path)).href)) as ModuleLike;
    if (!Object.prototype.hasOwnProperty.call(loaded, name)) return { error: `"${path}" has no such export "${name}"` };
    const fn = loaded[name];
    if (typeof fn !== "function") return { error: `the export "${name}" of "${path}" is not a function` };
    try {
      return { value: await (fn as (...a: string[]) => unknown)(...args) };
    } catch (thrown) {
      return { thrown: messageOf(thrown) };
    }
  } catch (error) {
    return { error: messageOf(error) };
  }
}

/** The recorded result of the call; fails by assertion when nothing was called, the call could not be made, or the call threw. */
function resultNow(stepText: string): unknown {
  assert.ok(call !== undefined, `${stepText}: no function was called before this step`);
  if ("error" in call) assert.fail(`${stepText}: the function could not be called (${call.error})`);
  if ("thrown" in call) assert.fail(`${stepText}: the call threw an error (${call.thrown})`);
  return call.value;
}

Then("the JSON file {string} has the key {string}", step, (path: string, keyPath: string) => {
  const stepText = `the JSON file "${path}" has the key "${keyPath}"`;
  assert.ok(valueAt(jsonNow(stepText, path), keyPath).found, `${stepText}: "${path}" has no value at "${keyPath}"`);
});

Then("the JSON file {string} has {string} set to {string}", step, (path: string, keyPath: string, text: string) => {
  const stepText = `the JSON file "${path}" has "${keyPath}" set to "${text}"`;
  const value = jsonValueNow(stepText, path, keyPath);
  assert.ok(asText(value) === text, `${stepText}: the value there is ${JSON.stringify(asText(value).slice(0, 300))}`);
});

Then("the JSON file {string} has {string} including {string}", step, (path: string, keyPath: string, text: string) => {
  const stepText = `the JSON file "${path}" has "${keyPath}" including "${text}"`;
  const value = jsonValueNow(stepText, path, keyPath);
  assert.ok(Array.isArray(value), `${stepText}: the value there is not a list (${JSON.stringify(asText(value).slice(0, 300))})`);
  assert.ok(value.some((item) => asText(item) === text), `${stepText}: the list does not hold it (found: ${JSON.stringify(value.map(asText)).slice(0, 300)})`);
});

When("I call the function {string} in {string} with {string}", step, async (name: string, path: string, text: string) => {
  call = await callFunction(name, path, [text]);
});

When("I call the function {string} in {string} with no arguments", step, async (name: string, path: string) => {
  call = await callFunction(name, path, []);
});

Then("the result is {string}", step, (text: string) => {
  const stepText = `the result is "${text}"`;
  const result = asText(resultNow(stepText));
  assert.ok(result === text, `${stepText}: the result is ${JSON.stringify(result.slice(0, 300))}`);
});

Then("the result contains {string}", step, (text: string) => {
  const stepText = `the result contains "${text}"`;
  const result = asText(resultNow(stepText));
  assert.ok(result.includes(text), `${stepText}: the result does not contain it (the result is ${JSON.stringify(result.slice(0, 300))})`);
});

Then("the call failed with a message containing {string}", step, (text: string) => {
  const stepText = `the call failed with a message containing "${text}"`;
  assert.ok(call !== undefined, `${stepText}: no function was called before this step`);
  if ("error" in call) assert.fail(`${stepText}: the function could not be called (${call.error})`);
  assert.ok("thrown" in call, `${stepText}: the call succeeded and did not fail`);
  const message = call.thrown;
  assert.ok(message.includes(text), `${stepText}: the error message is ${JSON.stringify(message.slice(0, 300))}`);
});
