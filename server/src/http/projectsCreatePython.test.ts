import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join, relative } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { PYTHON_COMMANDS } from "../jobs/createProject";
import type { ProjectsResponse } from "@shared/api";

const KIT_DIR = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits", "python");

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "projects-create-py-"));
  dirs.push(d);
  return d;
};

const ollamaCalls: string[] = [];
const fakeOllama = new Proxy({}, {
  get: (_t, prop) => (...args: unknown[]) => {
    ollamaCalls.push(`${String(prop)}(${args.length})`);
    throw new Error("Ollama must not be called when creating a project");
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

function walk(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name), base) : [relative(base, join(dir, e.name))]
  );
}
const snapshot = () => ({
  listing: existsSync(root) ? readdirSync(root).sort() : null,
  config: existsSync(configFile) ? readFileSync(configFile) : null,
});
function sh(cwd: string, cmd: string[]) {
  const r = Bun.spawnSync(cmd, { cwd });
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() };
}

describe("POST /v1/projects with language python", () => {
  it("M37-AC2: creates py-demo-1 from the Python kit as a one-commit git repository", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: root, projects: [] }));
    const res = await post({ name: "py-demo-1", language: "python" });
    expect(res.status).toBe(201);
    const folder = join(root, "py-demo-1");
    expect(await res.json()).toEqual({ project: { name: "py-demo-1", folder, language: "python", state: "ready" } });
    expect(readdirSync(root)).toEqual(["py-demo-1"]);

    expect(sh(folder, ["git", "rev-list", "--count", "HEAD"]).out.trim()).toBe("1");
    const tracked = sh(folder, ["git", "ls-tree", "-r", "--name-only", "HEAD"]).out.trim().split("\n").sort();
    expect(tracked).toEqual([...walk(KIT_DIR), "uv.lock"].sort());
    expect(sh(folder, ["git", "status", "--porcelain"]).out.trim()).toBe("");

    const listed = await list();
    expect(listed.map((p) => [p.name, p.language, p.state])).toEqual([["py-demo-1", "python", "ready"]]);
    const config = JSON.parse(readFileSync(configFile, "utf8")) as { projects: Array<{ commands: unknown }> };
    expect(config.projects[0]!.commands).toEqual(PYTHON_COMMANDS);

    const run = (cmd: string) => sh(folder, cmd.split(" "));
    const unit = run(PYTHON_COMMANDS.unit);
    expect(unit.code).toBe(0);
    expect(unit.out).toMatch(/^=+ 1 passed/m);
    expect(unit.out).not.toMatch(/failed/);
    expect(run(PYTHON_COMMANDS.typecheck).code).toBe(0);
    expect(run(PYTHON_COMMANDS.lint).code).toBe(0);
    const scen = run(PYTHON_COMMANDS.scenarios);
    expect(scen.code).toBe(0);
    expect(scen.out).toMatch(/^1 scenario passed, 0 failed/m);
  }, 300000);

  it("M37-AC3: refuses bad requests and changes nothing", async () => {
    mkdirSync(join(root, "occupied"));
    const cases: Array<[unknown, number, string]> = [
      [{ name: "bad name!", language: "python" }, 400, "invalid_name"],
      [{ name: "a/b", language: "python" }, 400, "invalid_name"],
      [{ name: "PY-DEMO-1", language: "python" }, 409, "name_taken"],
      [{ name: "occupied", language: "python" }, 409, "folder_exists"],
      [{ name: "ok", language: "rust" }, 400, "unsupported_language"],
    ];
    for (const [body, status, code] of cases) {
      const before = snapshot();
      const res = await post(body);
      const json = (await res.json()) as { error: string; message: string };
      expect([res.status, json.error]).toEqual([status, code]);
      expect(json.message.length).toBeGreaterThan(0);
      expect(snapshot()).toEqual(before);
    }
  });

  it("makes no Ollama call across all creates", () => {
    expect(ollamaCalls).toEqual([]);
  });
});
