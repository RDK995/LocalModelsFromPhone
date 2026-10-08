import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join, relative } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { DEFAULT_PROJECTS_ROOT } from "../jobs/projects";
import { DEFAULT_KIT_DIR } from "../jobs/createProject";
import type { ProjectsResponse } from "@shared/api";

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "projects-create-"));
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

describe("POST /v1/projects", () => {
  it("uses ~/Projects/ken-code as the default root", () => {
    expect(DEFAULT_PROJECTS_ROOT).toBe(join(process.env.HOME ?? "", "Projects", "ken-code"));
  });

  it("M36-AC2: creates demo-1 from the kit as a one-commit git repository", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: root, projects: [] }));
    const res = await post({ name: "demo-1", language: "typescript" });
    expect(res.status).toBe(201);
    const folder = join(root, "demo-1");
    expect(await res.json()).toEqual({ project: { name: "demo-1", folder, language: "typescript", state: "ready" } });
    expect(readdirSync(root)).toEqual(["demo-1"]);

    expect(sh(folder, ["git", "rev-list", "--count", "HEAD"]).out.trim()).toBe("1");
    const tracked = sh(folder, ["git", "ls-tree", "-r", "--name-only", "HEAD"]).out.trim().split("\n").sort();
    const kitFiles = walk(DEFAULT_KIT_DIR).filter((f) => !f.startsWith("node_modules/"));
    expect(tracked).toEqual([...kitFiles, "bun.lock"].sort());
    expect(sh(folder, ["git", "status", "--porcelain"]).out.trim()).toBe("");

    const listed = await list();
    expect(listed.map((p) => [p.name, p.state])).toEqual([["demo-1", "ready"]]);

    const unit = sh(folder, ["bun", "test"]);
    expect(unit.code).toBe(0);
    expect(unit.out).toMatch(/^ *1 pass$/m);
    expect(unit.out).toMatch(/^ *0 fail$/m);
    expect(sh(folder, ["bun", "run", "typecheck"]).code).toBe(0);
    expect(sh(folder, ["bun", "run", "lint"]).code).toBe(0);
    const scen = sh(folder, ["bun", "run", "scenarios"]);
    expect(scen.code).toBe(0);
    expect(scen.out).toMatch(/^1 scenario \(1 passed\)$/m);
  }, 180000);

  it("M36-AC3: refuses bad requests and changes nothing", async () => {
    mkdirSync(join(root, "occupied"));
    const cases: Array<[unknown, number, string]> = [
      [{ name: "bad name!", language: "typescript" }, 400, "invalid_name"],
      [{ name: "a/b", language: "typescript" }, 400, "invalid_name"],
      [{ name: "", language: "typescript" }, 400, "invalid_name"],
      [{ name: "x".repeat(65), language: "typescript" }, 400, "invalid_name"],
      [{ name: "ok", language: "python" }, 400, "unsupported_language"],
      [{ name: "ok", language: "rust" }, 400, "unsupported_language"],
      [{ name: "DEMO-1", language: "typescript" }, 409, "name_taken"],
      [{ name: "occupied", language: "typescript" }, 409, "folder_exists"],
    ];
    for (const [body, status, code] of cases) {
      const before = snapshot();
      const res = await post(body);
      const json = (await res.json()) as { error: string; message: string };
      expect([res.status, json.error]).toEqual([status, code]);
      expect(json.message.length).toBeGreaterThan(0);
      expect(snapshot()).toEqual(before);
    }
    expect(((await (await post({ name: "ok", language: "python" })).json()) as { message: string }).message).toContain("not available yet");
  });

  it("serialises concurrent creates of one name: exactly one wins", async () => {
    const results = await Promise.all([
      post({ name: "race", language: "typescript" }),
      post({ name: "race", language: "typescript" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  }, 180000);

  it("makes no Ollama call across all creates", () => {
    expect(ollamaCalls).toEqual([]);
  });
});
