import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// FR100 wiring: default features folder, the projects option absent, the jobs option absent, and the not-ready message.

const base = mkdtempSync(join(tmpdir(), "features-wiring-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fakeOllama = {
  chat: () => (async function* () {
    yield { message: { role: "assistant", content: "{}" }, done: true };
  })(),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const brokenFolder = join(base, "gone");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => {
  for (const s of servers) s.stop(true);
});

const jobsOpts = (dir: string, withFeatures = false) => ({
  jobsDir: join(dir, "jobs"),
  worktreesDir: join(dir, "worktrees"),
  scenarioReview: false,
  stepDefinitionReview: false,
  ...(withFeatures ? { featuresDir: join(dir, "features") } : {}),
});

const urlOf = (server: ReturnType<typeof createServer>) => (p: string) => `http://127.0.0.1:${server.port}${p}`;

describe("features wiring", () => {
  it("setup: a ready project and a broken one", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects.push({ ...cfg.projects[0], name: "broken", folder: brokenFolder });
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 180000);

  it("stores features in a default folder beside the jobs folder when no featuresDir is given", async () => {
    const dir = join(base, "default-folder");
    const server = createServer({
      ollama: fakeOllama,
      port: 0,
      projects: { configFile },
      jobs: jobsOpts(dir),
    });
    servers.push(server);
    const url = urlOf(server);
    const res = await fetch(url("/v1/features"), {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ project: "demo", description: "Add a dark mode" }),
    });
    expect(res.status).toBe(201);
    const f = (await res.json()) as any;
    const featuresFolder = join(dir, "features");
    expect(existsSync(join(featuresFolder, `${f.id}.json`))).toBe(true);
    expect(readdirSync(featuresFolder)).toContain(`${f.id}.json`);
  });

  it("refuses with unknown_project when no projects option is given", async () => {
    const dir = join(base, "no-projects");
    const server = createServer({
      ollama: fakeOllama,
      port: 0,
      jobs: jobsOpts(dir, true),
    });
    servers.push(server);
    const res = await fetch(urlOf(server)("/v1/features"), {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ project: "demo", description: "x" }),
    });
    expect(res.status).toBe(404);
    expect(((await res.json()) as any).error).toBe("unknown_project");
  });

  it("does not serve the feature routes when no jobs option is given", async () => {
    const server = createServer({
      ollama: fakeOllama,
      port: 0,
      projects: { configFile },
    });
    servers.push(server);
    const res = await fetch(urlOf(server)("/v1/features"), { headers: auth });
    expect(res.status).toBe(404);
  });

  it("answers project_refused with the exact not-ready message for a missing folder", async () => {
    const dir = join(base, "not-ready");
    const server = createServer({
      ollama: fakeOllama,
      port: 0,
      projects: { configFile },
      jobs: jobsOpts(dir, true),
    });
    servers.push(server);
    const res = await fetch(urlOf(server)("/v1/features"), {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ project: "broken", description: "x" }),
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.error).toBe("project_refused");
    expect(body.message).toBe(`The folder ${brokenFolder} does not exist.`);
  });
});
