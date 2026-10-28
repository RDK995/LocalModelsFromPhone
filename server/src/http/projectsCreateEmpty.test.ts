import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "../jobs/createProject";
import type { ProjectsResponse } from "@shared/api";
import type { ProjectCommands } from "../jobs/projects";

// M63k (FR114): the REAL starter kits are empty. The server tests normally point
// KEN_CODE_KITS_DIR at the greeting-sample fixture; these tests point it at the real kits/ folder.
const REAL_KITS_DIR = join(import.meta.dir, "..", "..", "..", "kits");
const previousKitsDir = process.env.KEN_CODE_KITS_DIR;
beforeAll(() => {
  process.env.KEN_CODE_KITS_DIR = REAL_KITS_DIR;
});
afterAll(() => {
  if (previousKitsDir === undefined) delete process.env.KEN_CODE_KITS_DIR;
  else process.env.KEN_CODE_KITS_DIR = previousKitsDir;
});

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "projects-create-empty-"));
  dirs.push(d);
  return d;
};

const fakeOllama = new Proxy({}, {
  get: (_t, prop) => () => {
    throw new Error(`Ollama must not be called when creating a project (${String(prop)})`);
  },
}) as unknown as OllamaStateClient;

const configDir = tmp();
const root = join(configDir, "root");
const configFile = join(configDir, "projects.json");

setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (body: unknown) => fetch(url("/v1/projects"), { method: "POST", headers: auth, body: JSON.stringify(body) });
const list = async () => ((await (await fetch(url("/v1/projects"), { headers: auth })).json()) as ProjectsResponse).projects;

function sh(cwd: string, cmd: string[]) {
  const r = Bun.spawnSync(cmd, { cwd });
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() };
}
const recordedCommands = (name: string) => {
  const config = JSON.parse(readFileSync(configFile, "utf8")) as {
    projects: Array<{ name: string; commands: ProjectCommands }>;
  };
  return config.projects.find((p) => p.name === name)!.commands;
};

/** Tool-only files that may be tracked even though they end in .ts or .py: they hold no project code and no tests. */
const TOOL_ONLY_FILES = new Set(["conftest.py", "kit-placeholder.test.ts"]);
const PLACEHOLDER = /(^|\/)\.gitkeep$|^features\/placeholder\.feature$/;

function expectNoProjectCode(folder: string) {
  const tracked = sh(folder, ["git", "ls-tree", "-r", "--name-only", "HEAD"]).out.trim().split("\n");
  for (const file of tracked) {
    const base = file.split("/").pop()!;
    if (/\.(ts|py)$/.test(file)) {
      expect({ file, allowed: TOOL_ONLY_FILES.has(file) }).toEqual({ file, allowed: true });
    }
    if (file.endsWith(".feature")) {
      // behave exits non-zero with no .feature file at all, so the Python kit keeps one without a Scenario.
      expect({ file, scenarios: /^\s*(Scenario|Scenario Outline|Example)\b/m.test(readFileSync(join(folder, file), "utf8")) }).toEqual({ file, scenarios: false });
    }
    if (TOOL_ONLY_FILES.has(file)) {
      expect({ file, defines: /\b(test|it|describe)\s*\(|def test_/.test(readFileSync(join(folder, file), "utf8")) }).toEqual({ file, defines: false });
    }
    if (/^(src|tests|features)\//.test(file)) {
      expect({ file, placeholder: PLACEHOLDER.test(file) }).toEqual({ file, placeholder: true });
    }
    expect(base.length).toBeGreaterThan(0);
  }
  expect(sh(folder, ["git", "rev-list", "--count", "HEAD"]).out.trim()).toBe("1");
  expect(sh(folder, ["git", "status", "--porcelain"]).out.trim()).toBe("");
}

const created: Record<string, string> = {};

describe("POST /v1/projects from the real, empty kits", () => {
  it("M63k-AC1: creates an empty TypeScript project: recorded as today, no source, test, scenario or steps", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: root, projects: [] }));
    const res = await post({ name: "empty-ts", language: "typescript" });
    expect(res.status).toBe(201);
    const folder = join(root, "empty-ts");
    expect(await res.json()).toEqual({ project: { name: "empty-ts", folder, language: "typescript", state: "ready" } });
    expect((await list()).map((p) => [p.name, p.language, p.state])).toEqual([["empty-ts", "typescript", "ready"]]);
    expect(recordedCommands("empty-ts")).toEqual(TYPESCRIPT_COMMANDS);
    created.typescript = folder;
    expectNoProjectCode(folder);
  }, 180000);

  it("M63k-AC1: creates an empty Python project: recorded as today, no source, test, scenario or steps", async () => {
    const res = await post({ name: "empty-py", language: "python" });
    expect(res.status).toBe(201);
    const folder = join(root, "empty-py");
    expect(await res.json()).toEqual({ project: { name: "empty-py", folder, language: "python", state: "ready" } });
    expect((await list()).map((p) => [p.name, p.language, p.state])).toEqual([
      ["empty-ts", "typescript", "ready"],
      ["empty-py", "python", "ready"],
    ]);
    expect(recordedCommands("empty-py")).toEqual(PYTHON_COMMANDS);
    created.python = folder;
    expectNoProjectCode(folder);
  }, 180000);

  for (const [language, name] of [["typescript", "empty-ts"], ["python", "empty-py"]] as const) {
    it(`M63k-AC2: every recorded command exits 0 on the new, empty ${language} project`, () => {
      const folder = created[language];
      expect(folder).toBeDefined();
      const commands = recordedCommands(name);
      for (const key of ["typecheck", "lint", "unit", "scenarios"] as const) {
        const cmd = commands[key]!;
        const r = sh(folder!, cmd.split(" "));
        expect({ key, cmd, code: r.code, out: r.code === 0 ? "" : r.out }).toEqual({ key, cmd, code: 0, out: "" });
      }
    }, 180000);
  }
});
