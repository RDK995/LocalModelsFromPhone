import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import type { FeatureState } from "@shared/api";

const base = mkdtempSync(join(tmpdir(), "feature-hold-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fakeOllama = {
  chat: () => (async function* () {
    yield { message: { role: "assistant", content: "{}" }, done: true };
  })(),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const featuresDir = join(base, "features");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { jobsDir: join(base, "jobs"), featuresDir, worktreesDir: join(base, "worktrees") },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body: unknown) => fetch(url(path), { method: "POST", headers: auth, body: JSON.stringify(body) });
const store = new FeatureStore(featuresDir);

const askJob = (project: string) => post("/v1/jobs", { project, request: "Add a thing" });
const askFeature = (project: string) => post("/v1/features", { project, description: "Another feature" });

async function expectHeld(res: Response, title: string, featureId: string) {
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("project_held_by_feature");
  expect(body.message).toBe(`This project has a feature underway: ${title}`);
  expect(body.reason).toBe(`This project has a feature underway: ${title}`);
  expect(body.feature_id).toBe(featureId);
}

describe("a feature holds its project (FR100)", () => {
  it("setup: two ready projects", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "alpha", language: "typescript" });
    await createProject(configFile, { name: "beta", language: "typescript" });
  }, 180000);

  let featureId = "";
  const title = "Add a dark mode";
  it("refuses a job and a feature on the held project, accepts them on another", async () => {
    const res = await post("/v1/features", { project: "alpha", description: title });
    expect(res.status).toBe(201);
    const f = (await res.json()) as any;
    featureId = f.id;
    expect(f.state).toBe("asking");
    await expectHeld(await askJob("alpha"), title, featureId);
    await expectHeld(await askFeature("alpha"), title, featureId);
    expect((await askJob("beta")).status).toBe(201);
    expect((await askFeature("beta")).status).toBe(201);
  });

  it("an unknown project is still unknown, not held", async () => {
    expect((await askJob("nothing")).status).toBe(404);
  });

  it("frees the project for done, stopped and not_agreed", async () => {
    for (const state of ["done", "stopped", "not_agreed"] as FeatureState[]) {
      store.update(featureId, { state });
      const job = await askJob("alpha");
      expect(job.status).toBe(201);
      const feature = await askFeature("alpha");
      expect(feature.status).toBe(201);
      // put alpha back to a clean slate: end the feature just created so the next loop starts free
      const created = (await feature.json()) as any;
      store.update(created.id, { state: "done" });
    }
  });

  it("holds the project in each of the six other states", async () => {
    const states: FeatureState[] = ["asking", "waiting_for_you", "planning", "waiting_for_plan_approval", "running", "paused"];
    for (const state of states) {
      store.update(featureId, { state });
      await expectHeld(await askJob("alpha"), title, featureId);
      await expectHeld(await askFeature("alpha"), title, featureId);
    }
  });

  it("uses the feature's current title", async () => {
    store.update(featureId, { state: "planning", title: "Dark mode with a switch" });
    await expectHeld(await askJob("alpha"), "Dark mode with a switch", featureId);
  });
});
