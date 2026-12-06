import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { startFakeOllama, type FakeOllama } from "./fake-ollama";
import {
  assertIsolated,
  prepareTestHome,
  restart,
  start,
  status,
  stop,
  testServerEnv,
  testServerPaths,
  type TestServerOptions,
} from "./test-server";

const base = mkdtempSync(join(tmpdir(), "test-server-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const jobModelFile = join(realHome, "job-model.json");
const codingModelsFile = join(realHome, "coding-models.json");
let fake: FakeOllama;
let opts: TestServerOptions;
const seenPids = new Set<number>();

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const mtime = (path: string) => statSync(path).mtimeMs;

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("x") });
  const port = probe.port;
  probe.stop(true);
  return port;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function get(host: string, port: number, path: string, token: string): Promise<Response> {
  return fetch(`http://${host}:${port}${path}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(3000) });
}

beforeAll(async () => {
  const { mkdirSync } = await import("node:fs");
  mkdirSync(realHome, { recursive: true });
  writeFileSync(jobModelFile, JSON.stringify({ model: "x", num_ctx: 4096, review_model: "x" }));
  writeFileSync(codingModelsFile, JSON.stringify({ models: ["x"], suggested: "x" }));
  fake = startFakeOllama();
  opts = { home: testHome, port: await freePort(), realHome, ollamaUrl: fake.url };
});

afterAll(async () => {
  try {
    await stop(opts);
  } catch {
    // fall through to the pid sweep
  }
  for (const pid of seenPids) {
    if (alive(pid)) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // already gone
      }
    }
  }
  fake?.stop();
  rmSync(base, { recursive: true, force: true });
});

describe("test-server launcher", () => {
  it("M63zi-AC2: every test-home path is under the test home and none is inside a real path", () => {
    const paths = testServerPaths(testHome);
    const real = [join(homedir(), ".phone-models"), join(homedir(), "Projects", "ken-code"), join(homedir(), "Library", "Logs", "phone-models")];
    const all = [paths.token, paths.jobs, paths.features, paths.worktrees, paths.projectsFile, paths.projectsRoot, paths.log, paths.pid];
    for (const p of all) {
      expect(p.startsWith(testHome + "/")).toBe(true);
      for (const r of real) expect(p === r || p.startsWith(r + "/")).toBe(false);
    }
    const defaults = testServerPaths(join(homedir(), ".phone-models-test"));
    for (const r of real) expect(defaults.token === r || defaults.token.startsWith(r + "/")).toBe(false);
    expect(() => assertIsolated(defaults)).not.toThrow();
  });

  it("M63zi-AC2: the env points model settings and Ollama at the real values by default and the rest at the test home", () => {
    const env = testServerEnv({ home: testHome, port: 7799 });
    const paths = testServerPaths(testHome);
    expect(env.PHONE_MODELS_PORT).toBe("7799");
    expect(env.PHONE_MODELS_TOKEN_FILE).toBe(paths.token);
    expect(env.PHONE_MODELS_JOBS_DIR).toBe(paths.jobs);
    expect(env.PHONE_MODELS_FEATURES_DIR).toBe(paths.features);
    expect(env.PHONE_MODELS_WORKTREES_DIR).toBe(paths.worktrees);
    expect(env.PHONE_MODELS_PROJECTS_FILE).toBe(paths.projectsFile);
    expect(env.PHONE_MODELS_JOB_MODEL_FILE).toBe(join(homedir(), ".phone-models", "job-model.json"));
    expect(env.PHONE_MODELS_CODING_MODELS_FILE).toBe(join(homedir(), ".phone-models", "coding-models.json"));
    expect(env.PHONE_MODELS_OLLAMA_URL).toBe("http://127.0.0.1:11434");
    const injected = testServerEnv({ home: testHome, port: 7799, realHome, ollamaUrl: "http://127.0.0.1:1" });
    expect(injected.PHONE_MODELS_JOB_MODEL_FILE).toBe(jobModelFile);
    expect(injected.PHONE_MODELS_CODING_MODELS_FILE).toBe(codingModelsFile);
    expect(injected.PHONE_MODELS_OLLAMA_URL).toBe("http://127.0.0.1:1");
  });

  it("M63zi-AC2: assertIsolated throws for a home inside a real path; start refuses port 7789", async () => {
    expect(() => assertIsolated(testServerPaths(join(homedir(), ".phone-models")))).toThrow();
    expect(() => assertIsolated(testServerPaths(join(homedir(), ".phone-models", "sub")))).toThrow();
    expect(() => assertIsolated(testServerPaths(join(homedir(), "Projects", "ken-code", "x")))).toThrow();
    expect(() => assertIsolated(testServerPaths(join(homedir(), "Library", "Logs", "phone-models")))).toThrow();
    expect(() => assertIsolated(testServerPaths(join(realHome, "inner")), realHome)).toThrow();
    await expect(start({ ...opts, port: 7789 })).rejects.toThrow(/7789/);
    expect(existsSync(testHome)).toBe(false);
  });

  it("M63zi-AC2: preparing the home makes the files and leaves the real config files untouched", () => {
    const before = [jobModelFile, codingModelsFile].map((p) => [sha(p), mtime(p)]);
    const token = prepareTestHome(opts);
    const paths = testServerPaths(testHome);
    expect(token.length).toBeGreaterThan(20);
    expect(statSync(paths.token).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(paths.projectsFile, "utf8"))).toEqual({ projects_root: paths.projectsRoot, projects: [] });
    for (const dir of [paths.jobs, paths.features, paths.worktrees, paths.projectsRoot]) expect(statSync(dir).isDirectory()).toBe(true);
    expect(prepareTestHome(opts)).toBe(token);
    expect([jobModelFile, codingModelsFile].map((p) => [sha(p), mtime(p)])).toEqual(before);
  });

  let firstPid = 0;
  let token = "";
  let realBefore: (string | number)[][] = [];
  const realSnapshot = () => [jobModelFile, codingModelsFile].map((p) => [sha(p), mtime(p)]);

  it("M63zi-AC1: start serves authenticated lists, refuses another token and non-loopback, token is 0600", async () => {
    realBefore = realSnapshot();
    const started = await start(opts);
    seenPids.add(started.pid);
    firstPid = started.pid;
    expect(alive(firstPid)).toBe(true);
    const paths = testServerPaths(testHome);
    token = readFileSync(paths.token, "utf8").trim();
    expect(statSync(paths.token).mode & 0o777).toBe(0o600);
    expect(readFileSync(paths.pid, "utf8").trim()).toBe(String(firstPid));
    expect(existsSync(paths.log)).toBe(true);
    for (const route of ["/v1/jobs", "/v1/features", "/v1/projects"]) {
      const res = await get("127.0.0.1", opts.port, route, token);
      expect(res.status).toBe(200);
      const body = (await res.json()) as unknown;
      const list = Array.isArray(body) ? body : (Object.values(body as object).find((v) => Array.isArray(v)) as unknown[]);
      expect(list).toEqual([]);
      const other = await get("127.0.0.1", opts.port, route, "not-the-test-token");
      expect(other.status).toBe(401);
    }
    const external = Object.values(networkInterfaces())
      .flat()
      .find((i) => i && i.family === "IPv4" && !i.internal);
    if (external) {
      await expect(get(external.address, opts.port, "/v1/jobs", token)).rejects.toBeDefined();
    } else {
      console.log("note: no non-loopback IPv4 address on this Mac; skipping the external-address assertion");
    }
    const again = await start(opts);
    expect(again.status).toBe("already_running");
    expect(again.pid).toBe(firstPid);
    expect(status(opts)).toMatchObject({ running: true, pid: firstPid, port: opts.port, home: testHome });
    expect(realSnapshot()).toEqual(realBefore);
  }, 60_000);

  it("M63zi-AC3: restart gives a new pid started after the old one ended and serves again", async () => {
    const result = await restart(opts);
    seenPids.add(result.pid);
    expect(result.pid).not.toBe(firstPid);
    expect(alive(firstPid)).toBe(false);
    const startedAt = new Date(spawnSync("ps", ["-o", "lstart=", "-p", String(result.pid)], { encoding: "utf8" }).stdout.trim()).getTime();
    expect(result.oldEndedAt).toBeGreaterThan(0);
    // ps start times have whole-second resolution
    expect(startedAt + 1000).toBeGreaterThan(result.oldEndedAt!);
    const res = await get("127.0.0.1", opts.port, "/v1/jobs", token);
    expect(res.status).toBe(200);
    expect(realSnapshot()).toEqual(realBefore);
  }, 60_000);

  it("M63zi-AC3: stop refuses a pid file naming another process, then stops the real test server", async () => {
    const paths = testServerPaths(testHome);
    const runningPid = Number(readFileSync(paths.pid, "utf8").trim());
    const sleeper = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      writeFileSync(paths.pid, String(sleeper.pid));
      const refused = await stop(opts);
      expect(refused.status).toBe("refused");
      expect(alive(sleeper.pid!)).toBe(true);
    } finally {
      sleeper.kill("SIGKILL");
    }
    writeFileSync(paths.pid, String(runningPid));
    const stopped = await stop(opts);
    expect(stopped.status).toBe("stopped");
    expect(alive(runningPid)).toBe(false);
    expect(existsSync(paths.pid)).toBe(false);
    await expect(get("127.0.0.1", opts.port, "/v1/jobs", token)).rejects.toBeDefined();
    expect(status(opts).running).toBe(false);
    expect(realSnapshot()).toEqual(realBefore);
  }, 60_000);
});
