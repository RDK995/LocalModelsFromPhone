import { describe, it, expect, afterEach } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import type { ProjectsResponse } from "@shared/api";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), "projects-api-"));
  dirs.push(d);
  return d;
}
const fakeOllama = {} as unknown as OllamaStateClient;
const commands = { unit: "u", typecheck: "t", lint: "l", scenarios: "s" };

async function get(configFile: string | undefined, token: string | null = "t") {
  setValidToken("t");
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    ...(configFile ? { projects: { configFile } } : {}),
  });
  try {
    return await fetch(`http://127.0.0.1:${server.port}/v1/projects`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } finally {
    server.stop(true);
  }
}

describe("GET /v1/projects (M36-AC1)", () => {
  it("lists ready and refused projects in file order", async () => {
    const root = tmp();
    const ready = join(root, "ready");
    mkdirSync(ready);
    expect(Bun.spawnSync(["git", "init", "-q", ready]).exitCode).toBe(0);
    const nogit = join(root, "nogit");
    mkdirSync(nogit);
    const file = join(root, "projects.json");
    const e = (name: string, folder: string, language = "typescript") => ({ name, folder, language, commands });
    writeFileSync(
      file,
      JSON.stringify({
        projects: [
          e("ready", ready),
          e("gone", join(root, "gone")),
          e("nogit", nogit),
          e("rusty", ready, "rust"),
        ],
      })
    );
    const res = await get(file);
    expect(res.status).toBe(200);
    const body = (await res.json()) as ProjectsResponse;
    expect(body.projects.map((p) => [p.name, p.state, "reason" in p ? p.reason : undefined])).toEqual([
      ["ready", "ready", undefined],
      ["gone", "refused", "folder_missing"],
      ["nogit", "refused", "not_git_repository"],
      ["rusty", "refused", "unsupported_language"],
    ]);
    expect(body.projects[0]).toEqual({ name: "ready", folder: ready, language: "typescript", state: "ready" });
    expect(typeof (body.projects[1] as { message: string }).message).toBe("string");
  });

  it("answers 401 without a token", async () => {
    expect((await get(undefined, null)).status).toBe(401);
  });

  it("answers an empty list when no registry is configured", async () => {
    const res = await get(undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ projects: [] });
  });

  it("answers an empty list for a missing config file", async () => {
    const res = await get(join(tmp(), "none.json"));
    expect(await res.json()).toEqual({ projects: [] });
  });

  it("answers 500 projects_config_invalid when the file has gone bad", async () => {
    const file = join(tmp(), "projects.json");
    writeFileSync(file, "{bad");
    const res = await get(file);
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string; message: string };
    expect(body.error).toBe("projects_config_invalid");
    expect(body.message).toContain(file);
  });
});
