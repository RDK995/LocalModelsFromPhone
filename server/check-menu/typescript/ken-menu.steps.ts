/**
 * FR163: the server's fixed check menu for TypeScript projects. One step definition per menu phrase (server/src/jobs/checkMenu.ts).
 * Copied into a job's working copy as features/steps/ken-menu.steps.ts. Imports only node: modules and @cucumber/cucumber (react, react-dom and happy-dom are loaded from the project folder at run time); every path
 * comes from process.cwd(); no temp folder, no install, no network. A When never throws: it records what happened and a later Then
 * reports it through node:assert.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { AfterAll, AfterStep, Before, Given, Then, When } from "@cucumber/cucumber";

const step = { timeout: 120000 };

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> };
type Recorded<T> = { value: T } | { error: string };
type CallRecord = { value: unknown } | { error: string } | { thrown: string };
type ActFunction = (callback: () => unknown) => Promise<void>;
type SimEventTarget = { dispatchEvent: (event: unknown) => boolean };
type SimElement = { value?: string; click: () => void; dispatchEvent: (event: unknown) => boolean; textContent: string | null };
type SimDocument = { head: { innerHTML: string }; body: { innerHTML: string; appendChild: (child: unknown) => unknown }; createElement: (tag: string) => unknown; querySelector: (selector: string) => SimElement | null; querySelectorAll: (selector: string) => ArrayLike<SimElement> };
type SimWindow = Record<string, new (type: string, init?: Record<string, unknown>) => unknown> & { document: SimDocument };
/** The simulated browser page of one scenario: the registered globals, React's act, and the mounted root. */
type SimulatedPage = { act: ActFunction; root: { render: (element: unknown) => void; unmount: () => void } | undefined; unregister: () => Promise<void> };
type CommandRun = { command: string; status: number | null; stdout: string; stderr: string; error: string };

let manifest: Recorded<Manifest> | undefined;
let files: Recorded<string[]> | undefined;
let ran: CommandRun | undefined;
let page: Recorded<string> | undefined;
let call: CallRecord | undefined;
let sim: SimulatedPage | undefined;
/** FR245: the saved browser data (localStorage and sessionStorage entries) of the scenario, kept across closing and opening the simulated page. */
let savedData: { local: [string, string][]; session: [string, string][] } = { local: [], session: [] };

/** FR258: the messages of the browser pop-ups (alert, confirm, prompt) the scenario's page showed, in order; kept across closing and opening the page. */
let shownAlerts: string[] = [];

/** FR259 (2): the messages the scenario's page wrote with console.log / info / warn / error, in order, each as its arguments joined by single spaces. */
let loggedMessages: string[] = [];
/** The real console functions put aside while the page's console calls are recorded; each console object is wrapped once. */
const consoleOriginals = new Map<Record<string, unknown>, Record<string, unknown>>();

Before(async () => {
  await closeSimulatedPage();
  restoreConsole();
  loggedMessages = [];
  shownAlerts = []; // every scenario starts with no pop-ups shown // the previous scenario's simulated page (FR166), if any, is removed before this one starts
  savedData = { local: [], session: [] }; // every scenario starts with no saved browser data
  page = undefined;
  call = undefined;
  manifest = undefined;
  files = undefined;
  ran = undefined;
});

/** Puts the real console functions back (a hook of its own after each scenario would add a step to cucumber's summary counts, so this runs when the next scenario starts and when the run ends). */
function restoreConsole(): void {
  for (const [target, originals] of consoleOriginals) Object.assign(target, originals);
  consoleOriginals.clear();
}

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
  if (sim !== undefined) return windowNow().document.body.innerHTML; // the live page: React may have drawn after the last recorded markup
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

// FR187 (1): must stay identical to the list in server/src/jobs/checkMenu.ts (FR187).
const BOOLEAN_ATTRIBUTES: readonly string[] = ["allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls", "default", "defer", "disabled", "formnovalidate", "hidden", "inert", "ismap", "itemscope", "loop", "multiple", "muted", "nomodule", "novalidate", "open", "playsinline", "readonly", "required", "reversed", "selected"];

Then("the page has an element {string} with the attribute {string} set to {string}", step, (tag: string, attribute: string, text: string) => {
  const stepText = `the page has an element "${tag}" with the attribute "${attribute}" set to "${text}"`;
  const html = pageNow(stepText);
  const elements = elementsOf(html, tag);
  assert.ok(elements.length > 0, `${stepText}: the page has no "${tag}" element`);
  const name = attribute.toLowerCase();
  const values = elements.map((e) => attributesOf(e.attributes).get(name));
  if (BOOLEAN_ATTRIBUTES.includes(name)) {
    const word = text.toLowerCase();
    if (word === "false") {
      assert.ok(values.every((v) => v === undefined), `${stepText}: a "${tag}" element has it (found: ${JSON.stringify(values)})`);
      return;
    }
    if (word === "true" || word === "" || word === name) {
      assert.ok(values.some((v) => v !== undefined), `${stepText}: no "${tag}" element has it (found: ${JSON.stringify(values)})`);
      return;
    }
  }
  if (name === "class") {
    // FR235 (1): the class names are compared as a set, so their order, repeats and extra spaces do not matter.
    const classNames = (value: string): Set<string> => new Set(value.split(/\s+/).filter((n) => n !== ""));
    const expected = classNames(text);
    const sets = values.map((v) => (v === undefined ? undefined : classNames(v)));
    assert.ok(
      sets.some((s) => s !== undefined && s.size === expected.size && [...expected].every((n) => s.has(n))),
      `${stepText}: no "${tag}" element has it (found: ${JSON.stringify(values)})`,
    );
    return;
  }
  assert.ok(values.some((v) => v === text), `${stepText}: no "${tag}" element has it (found: ${JSON.stringify(values)})`);
});

// FR252 (1): no element with this tag carries the attribute, whatever its value; works for any attribute name.
Then("the page has no element {string} with the attribute {string}", step, (tag: string, attribute: string) => {
  const stepText = `the page has no element "${tag}" with the attribute "${attribute}"`;
  const html = pageNow(stepText);
  const elements = elementsOf(html, tag);
  assert.ok(elements.length > 0, `${stepText}: the page has no "${tag}" element`);
  const name = attribute.toLowerCase();
  const values = elements.map((e) => attributesOf(e.attributes).get(name));
  assert.ok(values.every((v) => v === undefined), `${stepText}: a "${tag}" element has it (found: ${JSON.stringify(values)})`);
});

Then("the page contains the text {string}", step, (text: string) => {
  const stepText = `the page contains the text "${text}"`;
  const pageText = textOf(pageNow(stepText));
  assert.ok(pageText.includes(text), `${stepText}: the page text does not contain it (first 300 characters: ${JSON.stringify(pageText.slice(0, 300))})`);
});

Then("an alert popped up with the text {string}", step, (text: string) => {
  const stepText = `an alert popped up with the text "${text}"`;
  const collapse = (value: string): string => value.replace(/\s+/g, " ").trim();
  assert.ok(shownAlerts.length > 0, `${stepText}: no alert was shown`);
  assert.ok(shownAlerts.some((m) => collapse(m) === collapse(text)), `${stepText}: the alerts shown were ${JSON.stringify(shownAlerts)}`);
});

Then("no alert popped up", step, () => {
  assert.ok(shownAlerts.length === 0, `no alert popped up: the alerts shown were ${JSON.stringify(shownAlerts)}`);
});

Then("the console logged {string}", step, (text: string) => {
  const stepText = `the console logged "${text}"`;
  const collapse = (value: string): string => value.replace(/\s+/g, " ").trim();
  assert.ok(loggedMessages.length > 0, `${stepText}: nothing was logged to the console`);
  assert.ok(loggedMessages.some((m) => collapse(m).includes(collapse(text))), `${stepText}: the console messages were ${JSON.stringify(loggedMessages)}`);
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

// ---------------------------------------------------------------- a simulated browser page (FR166): open, type, click

const nameOf = (stepText: string, error: unknown): string => `${stepText}: ${messageOf(error)}`;

/** Copies the open window's saved browser data into the scenario's copy (FR245), so a page opened again later starts with it. Never throws. */
function keepSavedData(): void {
  try {
    const window = windowNow() as unknown as { localStorage: Storage; sessionStorage: Storage };
    const entries = (storage: Storage): [string, string][] => Array.from({ length: storage.length }, (_, i) => storage.key(i)).flatMap((key) => (key === null ? [] : [[key, storage.getItem(key) ?? ""] as [string, string]]));
    savedData = { local: entries(window.localStorage), session: entries(window.sessionStorage) };
  } catch {
    // no window or no storage to read; the earlier copy stays
  }
}

/** Puts the scenario's saved browser data into the freshly registered window (FR245), before any component or page script runs. Never throws. */
function restoreSavedData(): void {
  try {
    const window = windowNow() as unknown as { localStorage: Storage; sessionStorage: Storage };
    for (const [key, value] of savedData.local) window.localStorage.setItem(key, value);
    for (const [key, value] of savedData.session) window.sessionStorage.setItem(key, value);
  } catch {
    // the page has no storage to fill; it opens empty
  }
}

/** Takes the simulated page down after a scenario (or before a new one opens): unmounts the root inside act, then removes the globals. */
async function closeSimulatedPage(): Promise<void> {
  const open = sim;
  sim = undefined;
  if (open === undefined) return;
  keepSavedData();
  try {
    const root = open.root;
    if (root !== undefined) await open.act(() => root.unmount());
  } catch {
    // the component failed while unmounting; the page is removed all the same
  } finally {
    await open.unregister();
  }
}

// An After hook would count as a step in the run summary, so the page is removed by an AfterStep (which runs inside a step) once the
// scenario's last step has run or a step did not pass (the rest are skipped). Before and AfterAll catch anything left (e.g. an undefined step).
AfterStep(async ({ pickle, pickleStep, result }) => {
  if (pickle.steps[pickle.steps.length - 1]?.id === pickleStep.id || String(result?.status) !== "PASSED") await closeSimulatedPage();
});

AfterAll(async () => {
  restoreConsole();
  await closeSimulatedPage();
});

const windowNow = (): SimWindow => (globalThis as unknown as { window: SimWindow }).window;

/** Loads a package the way the project's own files do (this file sits inside the project), so React is the one copy the component uses. */
async function loadAsProjectFile(specifier: string): Promise<ModuleLike> {
  return (await import(specifier)) as ModuleLike;
}

/** FR258: replaces the page's alert, confirm and prompt with recorders (confirm answers yes, prompt answers its default or ""). */
function recordPopups(): void {
  const shown = (message: unknown): void => {
    shownAlerts.push(String(message ?? ""));
  };
  const recorders = {
    alert: (message?: unknown): void => shown(message),
    confirm: (message?: unknown): boolean => {
      shown(message);
      return true;
    },
    prompt: (message?: unknown, defaultValue?: unknown): string => {
      shown(message);
      return defaultValue === undefined || defaultValue === null ? "" : String(defaultValue);
    },
  };
  for (const target of [windowNow() as unknown as Record<string, unknown>, globalThis as unknown as Record<string, unknown>]) Object.assign(target, recorders);
}

/** FR259 (2): records what the page writes with console.log / info / warn / error (on the global console and the simulated window's), still passing each call on. */
function recordConsole(): void {
  const asText = (value: unknown): string => {
    if (typeof value === "string") return value;
    if (typeof value === "object" && value !== null) {
      try {
        return JSON.stringify(value) ?? String(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  };
  const targets = [(globalThis as unknown as { console?: unknown }).console, (windowNow() as unknown as { console?: unknown } | undefined)?.console];
  for (const target of targets) {
    if (typeof target !== "object" || target === null || consoleOriginals.has(target as Record<string, unknown>)) continue;
    const console_ = target as Record<string, unknown>;
    const originals: Record<string, unknown> = {};
    for (const level of ["log", "info", "warn", "error"]) {
      const original = console_[level];
      if (typeof original !== "function") continue;
      originals[level] = original;
      console_[level] = (...args: unknown[]): unknown => {
        loggedMessages.push(args.map(asText).join(" "));
        return (original as (...a: unknown[]) => unknown).apply(console_, args);
      };
    }
    consoleOriginals.set(console_, originals);
  }
}

/** Registers the project's happy-dom as the simulated page and records it in sim. Returns the page, or a plain error when happy-dom is missing or unusable. */
async function registerSimulatedPage(stepText: string): Promise<Recorded<SimulatedPage>> {
  let registered: { register: () => void; unregister: () => Promise<void> } | undefined;
  try {
    const registrator = await loadAsProjectFile("@happy-dom/global-registrator");
    registered = (registrator.GlobalRegistrator ?? (registrator.default as ModuleLike | undefined)?.GlobalRegistrator) as typeof registered;
  } catch (error) {
    return { error: `${stepText}: happy-dom is not installed in the project folder (${messageOf(error)})` };
  }
  if (registered === undefined) return { error: `${stepText}: happy-dom is not usable in the project folder` };
  const globalRegistrator = registered;
  // the page must exist before react-dom loads: it looks for a browser when it starts
  globalRegistrator.register();
  restoreSavedData();
  recordPopups();
  recordConsole();
  sim = { act: async (callback) => callback() as unknown as void, root: undefined, unregister: () => globalRegistrator.unregister() };
  return { value: sim };
}

/** Opens a component in a fresh simulated page with the project's own React; records the page markup or the error. */
async function openComponent(stepText: string, path: string, exportName: string): Promise<void> {
  await closeSimulatedPage();
  try {
    if (!existsSync(here(path))) {
      page = { error: nameOf(stepText, new Error(`Cannot find module "${path}" (no such file in the project folder)`)) };
      return;
    }
    if (!statSync(here(path)).isFile()) {
      page = { error: `${stepText}: "${path}" is a directory, not a file` };
      return;
    }
    const registeredPage = await registerSimulatedPage(stepText);
    if ("error" in registeredPage) {
      page = { error: registeredPage.error };
      return;
    }
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let react: ModuleLike;
    let client: ModuleLike;
    try {
      react = await loadAsProjectFile("react");
      client = await loadAsProjectFile("react-dom/client");
    } catch (error) {
      page = { error: `${stepText}: react and react-dom are not installed in the project folder (${messageOf(error)})` };
      return;
    }
    const reactApi = (react.default as ModuleLike | undefined) ?? react;
    const act = (react.act ?? reactApi.act) as ActFunction | undefined;
    const createElement = (react.createElement ?? reactApi.createElement) as ((component: unknown) => unknown) | undefined;
    const createRoot = (client.createRoot ?? (client.default as ModuleLike | undefined)?.createRoot) as ((container: unknown) => NonNullable<SimulatedPage["root"]>) | undefined;
    if (typeof act !== "function" || typeof createElement !== "function" || typeof createRoot !== "function") {
      page = { error: `${stepText}: react or react-dom is not usable in the project folder` };
      return;
    }
    registeredPage.value.act = act;
    ignoreStyleImports();
    const loaded = (await import(pathToFileURL(here(path)).href)) as ModuleLike;
    const component = loaded[exportName];
    if (typeof component !== "function") {
      page = { error: `${stepText}: "${path}" has no ${exportName === "default" ? "default export" : `export named "${exportName}"`} that is a component function` };
      return;
    }
    const container = windowNow().document.createElement("div");
    windowNow().document.body.appendChild(container);
    const root = createRoot(container);
    registeredPage.value.root = root;
    await act(() => root.render(createElement(component)));
    page = { value: windowNow().document.body.innerHTML };
  } catch (error) {
    page = { error: nameOf(stepText, error) };
  }
}

let pageRuns = 0;

/** Opens a plain HTML file in a fresh simulated page: head and body go in without running scripts, then each module script runs in order. Records the page markup or the error. */
async function openPage(stepText: string, path: string): Promise<void> {
  await closeSimulatedPage();
  try {
    if (!existsSync(here(path))) {
      page = { error: nameOf(stepText, new Error(`no such file "${path}" in the project folder`)) };
      return;
    }
    if (!statSync(here(path)).isFile()) {
      page = { error: `${stepText}: "${path}" is a directory, not a file` };
      return;
    }
    const html = readFileSync(here(path), "utf8");
    const registeredPage = await registerSimulatedPage(stepText);
    if ("error" in registeredPage) {
      page = { error: registeredPage.error };
      return;
    }
    const modules: string[] = [];
    const markup = html.replace(/<script\b((?:"[^"]*"|'[^']*'|[^>"'])*)>[\s\S]*?<\/script\s*>/gi, (_whole, attributes: string) => {
      const found = attributesOf(attributes);
      const src = found.get("src");
      if (found.get("type")?.toLowerCase() === "module" && src !== undefined) modules.push(src);
      return "";
    });
    const headMarkup = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(markup)?.[1] ?? "";
    const bodyMarkup = /<body\b[^>]*>([\s\S]*?)(?:<\/body\s*>|$)/i.exec(markup)?.[1] ?? markup.replace(/<head\b[\s\S]*?<\/head\s*>/i, "").replace(/<\/?(?:html|body)\b[^>]*>|<!doctype[^>]*>/gi, "");
    const document = windowNow().document;
    document.head.innerHTML = headMarkup;
    document.body.innerHTML = bodyMarkup;
    ignoreStyleImports();
    let reactAct: ActFunction | undefined;
    try {
      const react = await loadAsProjectFile("react");
      const candidate = react.act ?? (react.default as ModuleLike | undefined)?.act;
      if (typeof candidate === "function") reactAct = candidate as ActFunction;
    } catch {
      // a plain page never needed react
    }
    if (reactAct !== undefined) {
      (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
      registeredPage.value.act = reactAct;
    }
    const runAct: ActFunction = reactAct ?? (async (callback) => void (await callback()));
    page = undefined; // a script error below sets it; an early return inside the callback leaves that error
    await runAct(async () => {
      for (const src of modules) {
        const resolved = src.startsWith("/") ? resolve(process.cwd(), `.${src.split(/[?#]/)[0]}`) : resolve(dirname(here(path)), src.split(/[?#]/)[0] ?? "");
        const inside = relative(process.cwd(), resolved);
        if (inside === "" || inside.startsWith("..") || isAbsolute(inside)) {
          page = { error: `${stepText}: the script "${src}" is outside the project folder` };
          return;
        }
        if (!existsSync(resolved) || !statSync(resolved).isFile()) {
          page = { error: `${stepText}: the script "${src}" was not found (no such file in the project folder)` };
          return;
        }
        pageRuns += 1;
        await import(`${resolved}?ken-run=${pageRuns}`); // a fresh query string on the path runs the script again in every scenario (the runtime reuses a file: URL with a query)
      }
      const eventWindow = (globalThis as unknown as { window: SimEventTarget & Record<string, new (type: string) => unknown> }).window;
      (document as unknown as SimEventTarget).dispatchEvent(new (eventWindow.Event as new (type: string) => unknown)("DOMContentLoaded"));
      eventWindow.dispatchEvent(new (eventWindow.Event as new (type: string) => unknown)("load"));
    });
    if (page !== undefined) return;
    page = { value: document.body.innerHTML };
  } catch (error) {
    page = { error: nameOf(stepText, error) };
  }
}

/** Runs an interaction on the first element a selector finds, inside act, and refreshes the recorded page markup. Records, never throws. */
async function interact(stepText: string, find: (document: SimDocument) => SimElement | string, act: (element: SimElement, window: SimWindow) => void): Promise<void> {
  if (page !== undefined && "error" in page) return; // the open already failed; keep that error
  if (sim === undefined) {
    page = { error: `${stepText}: nothing was opened before this step (open a component first)` };
    return;
  }
  try {
    const document = windowNow().document;
    const found = find(document);
    if (typeof found === "string") {
      page = { error: `${stepText}: ${found}` };
      return;
    }
    await sim.act(() => act(found, windowNow()));
    await new Promise((r) => setTimeout(r, 0));
    page = { value: document.body.innerHTML };
  } catch (error) {
    page = { error: nameOf(stepText, error) };
  }
}

const bySelector =
  (selector: string) =>
  (document: SimDocument): SimElement | string => {
    let found: SimElement | null;
    try {
      found = document.querySelector(selector);
    } catch (error) {
      return `"${selector}" is not a selector that parses (${messageOf(error)})`;
    }
    return found ?? `the page has no element matching "${selector}"`;
  };

When("I open the component in {string}", step, async (path: string) => {
  await openComponent(`I open the component in "${path}"`, path, "default");
});

When("I open the component {string} in {string}", step, async (name: string, path: string) => {
  await openComponent(`I open the component "${name}" in "${path}"`, path, name);
});

When("I open the page {string}", step, async (path: string) => {
  await openPage(`I open the page "${path}"`, path);
});

When("I type {string} into {string}", step, async (text: string, selector: string) => {
  await interact(`I type "${text}" into "${selector}"`, bySelector(selector), (element, window) => {
    const owner = window[element instanceof (window.HTMLTextAreaElement as unknown as new () => object) ? "HTMLTextAreaElement" : "HTMLInputElement"] as unknown as { prototype: object };
    const setter = Object.getOwnPropertyDescriptor(owner.prototype, "value")?.set;
    if (setter === undefined) throw new Error("the page has no native value setter for this element");
    setter.call(element, text);
    element.dispatchEvent(new window.Event("input", { bubbles: true }));
    element.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
});

When("I click {string}", step, async (selector: string) => {
  await interact(`I click "${selector}"`, bySelector(selector), (element) => element.click());
});

When("I click the button with the text {string}", step, async (text: string) => {
  await interact(
    `I click the button with the text "${text}"`,
    (document) => Array.from(document.querySelectorAll("button, input[type=submit]")).find((b) => (b.textContent ?? "").includes(text) || (b.value ?? "").includes(text)) ?? `the page has no button with the text "${text}"`,
    (element) => element.click(),
  );
});

Then("the field {string} has the value {string}", step, (selector: string, text: string) => {
  const stepText = `the field "${selector}" has the value "${text}"`;
  assert.ok(sim !== undefined || (page !== undefined && "error" in page), `${stepText}: nothing was opened before this step`);
  if (page !== undefined && "error" in page) assert.fail(`${stepText}: the page could not be opened or used (${page.error})`);
  let field: SimElement | null;
  try {
    field = windowNow().document.querySelector(selector);
  } catch (error) {
    return assert.fail(`${stepText}: the selector cannot be used (${messageOf(error)})`);
  }
  assert.ok(field !== null, `${stepText}: the page has no element matching "${selector}"`);
  assert.ok(field.value === text, `${stepText}: the field holds ${JSON.stringify(String(field.value).slice(0, 300))}`);
});

Then("the element {string} has the text {string}", step, (selector: string, text: string) => {
  const stepText = `the element "${selector}" has the text "${text}"`;
  assert.ok(sim !== undefined || (page !== undefined && "error" in page), `${stepText}: nothing was opened before this step`);
  if (page !== undefined && "error" in page) assert.fail(`${stepText}: the page could not be opened or used (${page.error})`);
  let element: SimElement | null;
  try {
    element = windowNow().document.querySelector(selector);
  } catch (error) {
    return assert.fail(`${stepText}: the selector cannot be used (${messageOf(error)})`);
  }
  assert.ok(element !== null, `${stepText}: the page has no element matching "${selector}"`);
  const held = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  assert.ok(held.includes(text.replace(/\s+/g, " ").trim()), `${stepText}: the element holds ${JSON.stringify(held.slice(0, 300))}`);
});
