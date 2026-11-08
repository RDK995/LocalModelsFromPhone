/**
 * FR163: the server's fixed check menu for TypeScript projects. One step definition per menu phrase (server/src/jobs/checkMenu.ts).
 * Copied into a job's working copy as features/steps/ken-menu.steps.ts. Imports only node: modules and @cucumber/cucumber; every path
 * comes from process.cwd(); no temp folder, no install, no network. A When never throws: it records what happened and a later Then
 * reports it through node:assert.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { Before, Given, Then, When } from "@cucumber/cucumber";

const step = { timeout: 120000 };

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; scripts?: Record<string, string> };
type Recorded<T> = { value: T } | { error: string };
type CommandRun = { command: string; status: number | null; stdout: string; stderr: string; error: string };

let manifest: Recorded<Manifest> | undefined;
let files: Recorded<string[]> | undefined;
let ran: CommandRun | undefined;

Before(() => {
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
