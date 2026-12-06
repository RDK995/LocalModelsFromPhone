import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";

const base = mkdtempSync(join(tmpdir(), "features-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fakeOllama = {
  chat: () => (async function* () {
    yield { message: { role: "assistant", content: "{}" }, done: true };
  })(),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const featuresDir = join(base, "features");
setValidToken("t");
const start = () =>
  createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir, featuresDir, worktreesDir: join(base, "worktrees") } });
let server = start();
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body: unknown) => fetch(url(path), { method: "POST", headers: auth, body: JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

describe("features API", () => {
  it("setup: a ready project and a broken one", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects.push({ ...cfg.projects[0], name: "broken", folder: join(base, "gone") });
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 180000);

  it("requires a bearer token", async () => {
    expect((await fetch(url("/v1/features"))).status).toBe(401);
    expect((await fetch(url("/v1/features"), { method: "POST" })).status).toBe(401);
  });

  it("refuses a bad body, an unknown project and a not-ready project with words", async () => {
    const notJson = await fetch(url("/v1/features"), { method: "POST", headers: auth, body: "nope" });
    expect(notJson.status).toBe(400);
    expect(((await notJson.json()) as any).error).toBe("invalid_request");
    for (const description of [undefined, "", "   "]) {
      const res = await post("/v1/features", { project: "demo", description });
      expect(res.status).toBe(400);
      const body = (await res.json()) as any;
      expect(body.error).toBe("invalid_request");
      expect(body.message.length).toBeGreaterThan(0);
    }
    const unknown = await post("/v1/features", { project: "nothing", description: "x" });
    expect(unknown.status).toBe(404);
    const ub = (await unknown.json()) as any;
    expect(ub.error).toBe("unknown_project");
    expect(ub.message).toContain("nothing");
    const broken = await post("/v1/features", { project: "broken", description: "x" });
    expect(broken.status).toBe(409);
    const bb = (await broken.json()) as any;
    expect(bb.error).toBe("project_refused");
    expect(bb.message.length).toBeGreaterThan(0);
    expect(await get("/v1/features").then((r) => r.json())).toEqual({ features: [] });
  });

  let id = "";
  it("creates a feature in asking, listed and fetched", async () => {
    const res = await post("/v1/features", { project: "demo", description: "  Add a dark mode\nwith a switch  " });
    expect(res.status).toBe(201);
    const f = (await res.json()) as any;
    id = f.id;
    expect(f).toMatchObject({ project: "demo", language: "typescript", description: "Add a dark mode\nwith a switch", title: "Add a dark mode", state: "asking" });
    expect(f.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Date(f.created_at).toISOString()).toBe(f.created_at);
    expect(new Date(f.updated_at).toISOString()).toBe(f.updated_at);
    const list = (await (await get("/v1/features")).json()) as any;
    expect(list.features.map((x: any) => x.id)).toEqual([id]);
    expect(((await (await get("/v1/features?project=other")).json()) as any).features).toEqual([]);
    expect(((await (await get("/v1/features?project=demo")).json()) as any).features).toHaveLength(1);
    expect(await (await get(`/v1/features/${id}`)).json()).toEqual(f);
    const missing = await get("/v1/features/nope");
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as any).error).toBe("feature_not_found");
  });

  it("survives a server restart", async () => {
    const before = (await (await get(`/v1/features/${id}`)).json()) as any;
    new FeatureStore(featuresDir).update(id, { state: "waiting_for_you" });
    server.stop(true);
    server = start();
    const list = (await (await get("/v1/features")).json()) as any;
    expect(list.features).toHaveLength(1);
    expect(list.features[0]).toMatchObject({ id, project: before.project, description: before.description, state: "waiting_for_you" });
  });
});
