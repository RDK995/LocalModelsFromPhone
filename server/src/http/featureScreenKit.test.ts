import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { JobStore } from "../jobs/jobStore";
import { createProject, PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "../jobs/createProject";
import { appendProject } from "../jobs/projects";
import { SCREEN_KIT_COMMIT_MESSAGE } from "../jobs/screenKitLay";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzza-T3 / FR242 (2): approving a TypeScript feature that names a screen lays the screen kit on the feature branch as one
 * server commit before job 1 is made. Stub model, the greeting-kits fixtures; the first test uses the real installer.
 */

process.env.KEN_CODE_KITS_DIR = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits");
const base = mkdtempSync(join(tmpdir(), "feature-screen-kit-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const SCREEN_REQUEST = "Front end screen with a header a text input field and a submit button";
const WORD_COUNT_REQUEST = (JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "..", ".harness", "e2e", "test-features.json"), "utf-8")).features as { name: string; request: string }[]).find((f) => f.name === "e2e-word-count")!.request;
const scenarioOf = (starter: boolean) => ({
  name: "Shout at Ann",
  label: "new",
  // the starter-kit project already has the "name" and "greet" steps; a project of the owner's own has none, so every step is new
  given: [starter ? { phrase: "the name {string}", args: ["Ann"] } : { new_step: 'the name "Ann"' }],
  when: [starter ? { phrase: "I greet them", args: [] } : { new_step: "I greet them loudly" }],
  then: [{ new_step: 'the loud greeting number 1 reads "HELLO, ANN!"' }],
});
const planOf = (starter: boolean) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }],
    checks: { feature: "Shout option", scenarios: [scenarioOf(starter)] },
  });
const checksOf = (starter: boolean) => JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenarioOf(starter), job: 1 }] });

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" } }),
});
afterAll(() => fake.stop());
const client = new OllamaClient(fake.url);
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
const featureStore = new FeatureStore(join(base, "features"));
const jobStore = new JobStore(join(base, "jobs"));
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

/** The injected installer: counts its calls, writes a fake lockfile, or fails. */
let installCalls = 0;
let installMode: "ok" | "fail" | "real" = "real";
const screenKitInstall = async (dir: string) => {
  installCalls++;
  if (installMode === "fail") return { ok: false as const, detail: "the package registry could not be reached" };
  writeFileSync(join(dir, "bun.lock"), "fake lock\n");
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  return { ok: true as const };
};
// The real default installer is used by passing no option; the injected one only when a test asks for it.
const generations = new GenerationManager(ollama);
const buildServer = (inject: boolean) =>
  createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, "jobs"),
      featuresDir: join(base, "features"),
      worktreesDir: join(base, "wt"),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureJobs: true,
      scenarioReview: false,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
      ...(inject ? { screenKitInstall } : {}),
    },
  });
const realServer = buildServer(false);
const stubServer = buildServer(true);
afterAll(() => {
  realServer.stop(true);
  stubServer.stop(true);
});
const call = (server: ReturnType<typeof buildServer>, path: string, init: RequestInit = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth, ...init });
async function waitFor(server: ReturnType<typeof buildServer>, path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await call(server, path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}

const git = (folder: string, ...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=Owner", "-c", "user.email=owner@localhost", ...args], { cwd: folder, encoding: "utf-8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const addFiles = (folder: string, files: Record<string, string>, message: string) => {
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(folder, p, ".."), { recursive: true });
    writeFileSync(join(folder, p), c);
  }
  git(folder, "add", "-A");
  git(folder, "commit", "-q", "-m", message);
};
/** A TypeScript project of the owner's own: a git repo with a package.json, tsconfig.json and a few owner commits, registered by name. */
function ownerProject(name: string, language: "typescript" | "python" = "typescript", extra: Record<string, string> = {}): string {
  const folder = join(base, "own", name);
  mkdirSync(folder, { recursive: true });
  git(folder, "init", "-q", "-b", "main");
  if (language === "typescript") {
    addFiles(folder, { "package.json": JSON.stringify({ name, version: "1.2.3", private: true, dependencies: { "own-dep": "1.0.0" } }, null, 2) + "\n", "tsconfig.json": JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["ES2022"], strict: false } }, null, 2) + "\n" }, "owner one");
    addFiles(folder, { "src/index.ts": "export const x = 1;\n" }, "owner two");
  } else {
    addFiles(folder, { "pyproject.toml": "[project]\nname = \"mine\"\n", "src/main.py": "x = 1\n" }, "owner one");
  }
  if (Object.keys(extra).length) addFiles(folder, extra, "owner three");
  appendProject(configFile, { name, folder, language, commands: language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS } as any);
  return folder;
}
const projectFolderOf = (name: string): string => JSON.parse(readFileSync(configFile, "utf-8")).projects.find((p: any) => p.name === name).folder;
const snapshot = (folder: string) => ({ head: git(folder, "rev-parse", "HEAD"), branch: git(folder, "symbolic-ref", "HEAD"), status: git(folder, "status", "--porcelain"), branches: git(folder, "branch", "--list") });

/** Asks for a feature, plans it with the stub model and approves the plan. Returns the response and the stored feature. */
async function approveFeature(server: ReturnType<typeof buildServer>, project: string, description: string, starter = false): Promise<{ res: Response; body: any; id: string }> {
  replies = [ENOUGH, planOf(starter), checksOf(starter)];
  const made = await call(server, "/v1/features", { method: "POST", body: JSON.stringify({ project, description }) });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(server, `/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [];
  const res = await call(server, `/v1/features/${id}/plan/approve`, { method: "POST" });
  const body = await res.json();
  if (res.status === 200) await stopFeature(server, id);
  return { res, body, id };
}
/** Stops a feature whose job 1 is running, so its background model calls cannot take the next test's scripted replies. */
async function stopFeature(server: ReturnType<typeof buildServer>, id: string): Promise<void> {
  if (featureStore.get(id)?.state === "stopped") return;
  await call(server, `/v1/features/${id}/stop`, { method: "POST", body: JSON.stringify({ confirm_reply: true }) });
  await waitFor(server, `/v1/features/${id}`, (f) => f.state === "stopped", "stopped");
  await Bun.sleep(200);
}
const commitsOnBranch = (folder: string, feature: any): string[] =>
  git(folder, "log", "--format=%s", `${feature.base_commit}..${feature.branch}`).split("\n").filter(Boolean);
const kinds = (feature: any): string[] => (feature.events ?? []).map((e: any) => e.kind);
/** The file's exact bytes at a commit or branch, with no trimming. */
const showRaw = (folder: string, rev: string, path: string): Buffer => {
  const r = spawnSync("git", ["show", `${rev}:${path}`], { cwd: folder });
  if (r.status !== 0) throw new Error(`git show ${rev}:${path}: ${r.stderr}`);
  return r.stdout as Buffer;
};
/** The project's own package.json and tsconfig.json entries at base_commit are all still on the branch (lib may only grow). */
function expectOwnConfigKept(folder: string, feature: any): void {
  const pkgBefore = JSON.parse(git(folder, "show", `${feature.base_commit}:package.json`));
  const pkgAfter = JSON.parse(git(folder, "show", `${feature.branch}:package.json`));
  for (const [key, value] of Object.entries(pkgBefore)) {
    if (value !== null && typeof value === "object") for (const [k, v] of Object.entries(value as object)) expect(pkgAfter[key][k]).toEqual(v);
    else expect(pkgAfter[key]).toEqual(value);
  }
  const tsBefore = JSON.parse(git(folder, "show", `${feature.base_commit}:tsconfig.json`));
  const tsAfter = JSON.parse(git(folder, "show", `${feature.branch}:tsconfig.json`));
  for (const [key, value] of Object.entries(tsBefore.compilerOptions)) {
    if (key === "lib") for (const entry of value as string[]) expect(tsAfter.compilerOptions.lib).toContain(entry);
    else expect(tsAfter.compilerOptions[key]).toEqual(value);
  }
  for (const [key, value] of Object.entries(tsBefore)) if (key !== "compilerOptions") expect(tsAfter[key]).toEqual(value);
}
/** Job 1 is made after the kit commit, for this feature's branch, and its base is (or will be) a commit that holds the kit commit. */
function expectJobOneOnKit(folder: string, feature: any, kitCommit: string, kitAt: string): void {
  expect(feature.jobs?.length).toBe(1);
  const job = jobStore.load(feature.jobs[0].id)!;
  expect(job).not.toBeNull();
  expect(job.feature?.branch).toBe(feature.branch);
  expect(job.feature?.index).toBe(1);
  expect(Date.parse(job.created_at)).toBeGreaterThanOrEqual(Date.parse(kitAt));
  const jobBase = job.worktree?.base_commit ?? git(folder, "rev-parse", job.feature!.branch);
  expect(spawnSync("git", ["merge-base", "--is-ancestor", kitCommit, jobBase], { cwd: folder }).status).toBe(0);
}

describe("screen kit lay-on at plan approval (M63zzzzzza-T3, FR242 (2))", () => {
  it("M63zzzzzza-AC2: a fresh project: one kit commit on the branch before job 1, with the real installer", async () => {
    await createProject(configFile, { name: "fresh", language: "typescript" });
    const folder = projectFolderOf("fresh");
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    git(folder, "add", "-A");
    git(folder, "commit", "-q", "-m", "base", "--allow-empty");
    const { res, body, id } = await approveFeature(realServer, "fresh", SCREEN_REQUEST, true);
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;
    expect(commitsOnBranch(folder, feature)).toEqual([SCREEN_KIT_COMMIT_MESSAGE]);
    const changed = git(folder, "diff", "--name-only", feature.base_commit!, feature.branch!).split("\n");
    for (const f of ["package.json", "tsconfig.json", "bun.lock", "bunfig.toml", "src/App.tsx"]) expect(changed).toContain(f);
    const pkg = JSON.parse(git(folder, "show", `${feature.branch}:package.json`));
    expect(pkg.kenCodeKit).toBe("typescript-screen");
    expect(pkg.dependencies["left-pad"]).toBeDefined();
    const ts = JSON.parse(git(folder, "show", `${feature.branch}:tsconfig.json`));
    expect(ts.compilerOptions.lib).toContain("DOM");
    expect(ts.compilerOptions.jsx).toBe("react-jsx");
    expectOwnConfigKept(folder, feature);
    const set = (feature.events ?? []).find((e) => e.kind === "screen_kit_set")!;
    expect(set.commit).toBe(git(folder, "rev-parse", feature.branch!));
    expect(set.files).toContain("src/App.tsx");
    expect(body.jobs?.length ?? feature.jobs?.length).toBe(1);
    expectJobOneOnKit(folder, feature, set.commit!, set.at);
  }, 240000);

  it("M63zzzzzza-AC2: an existing project with owner commits: the same single commit, the project's checkout untouched", async () => {
    const folder = ownerProject("owned");
    const before = snapshot(folder);
    const log = git(folder, "log", "--format=%H");
    const { res, id } = await approveFeature(stubServer, "owned", SCREEN_REQUEST);
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;
    expect(commitsOnBranch(folder, feature)).toEqual([SCREEN_KIT_COMMIT_MESSAGE]);
    expect(git(folder, "log", "--format=%H", feature.base_commit!)).toBe(log);
    expect(snapshot(folder).head).toBe(before.head);
    expect(snapshot(folder).branch).toBe(before.branch);
    expect(snapshot(folder).status).toBe(before.status);
    expect(kinds(feature)).toContain("screen_kit_set");
    expect(JSON.parse(git(folder, "show", `${feature.branch}:package.json`)).dependencies["own-dep"]).toBe("1.0.0");
    expectOwnConfigKept(folder, feature);
    const set = (feature.events ?? []).find((e) => e.kind === "screen_kit_set")!;
    expect(set.commit).toBe(git(folder, "rev-parse", feature.branch!));
    expectJobOneOnKit(folder, feature, set.commit!, set.at);
  }, 120000);

  it("M63zzzzzza-AC3: a second screen feature after the first is finished: no new commit, kit present, installer not called", async () => {
    const folder = ownerProject("second");
    const first = await approveFeature(stubServer, "second", SCREEN_REQUEST);
    expect(first.res.status).toBe(200);
    const one = featureStore.get(first.id)!;
    featureStore.update(first.id, { state: "stopped", stopped_at: new Date().toISOString() });
    git(folder, "merge", "--ff-only", one.branch!);
    installCalls = 0;
    const second = await approveFeature(stubServer, "second", SCREEN_REQUEST);
    expect(second.res.status).toBe(200);
    const two = featureStore.get(second.id)!;
    expect(git(folder, "rev-parse", two.branch!)).toBe(two.base_commit!);
    expect(kinds(two)).toContain("screen_kit_present");
    expect(kinds(two)).not.toContain("screen_kit_set");
    expect(installCalls).toBe(0);
  }, 120000);

  it("M63zzzzzza-AC2: the project's own src/App.tsx is kept byte for byte and reported", async () => {
    // deliberately unusual bytes: CRLF line ends, trailing spaces and tab, no final newline
    const own = "export default function App() {\r\n  return null;  \r\n}\r\n\r\n \t";
    const folder = ownerProject("ownapp", "typescript", { "src/App.tsx": own });
    const { res, id } = await approveFeature(stubServer, "ownapp", SCREEN_REQUEST);
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;
    expect(showRaw(folder, feature.base_commit!, "src/App.tsx").equals(Buffer.from(own, "utf-8"))).toBe(true);
    expect(showRaw(folder, feature.branch!, "src/App.tsx").equals(Buffer.from(own, "utf-8"))).toBe(true);
    expect(readFileSync(join(folder, "src", "App.tsx")).equals(Buffer.from(own, "utf-8"))).toBe(true);
    const kept = (feature.events ?? []).filter((e) => e.kind === "screen_kit_file_kept");
    expect(kept.some((e) => e.detail.includes("src/App.tsx"))).toBe(true);
  }, 120000);

  it("M63zzzzzza-AC3: a failing install stops the feature with a plain reason and makes no job", async () => {
    const folder = ownerProject("failing");
    installMode = "fail";
    try {
      const { res, body, id } = await approveFeature(stubServer, "failing", SCREEN_REQUEST);
      expect(res.status).toBe(409);
      expect(body.error).toBe("screen_kit_failed");
      expect(typeof body.reason).toBe("string");
      expect(body.reason.length).toBeGreaterThan(10);
      const feature = featureStore.get(id)!;
      expect(feature.state).toBe("stopped");
      expect(feature.stopped_at).toBeTruthy();
      expect(feature.stopped_reason).toBe(body.reason);
      expect(kinds(feature)).toContain("screen_kit_failed");
      expect(feature.jobs ?? []).toEqual([]);
      expect(git(folder, "rev-parse", feature.branch!)).toBe(feature.base_commit!);
    } finally {
      installMode = "real";
    }
  }, 120000);

  it("M63zzzzzza-AC4: a non-screen feature on a TypeScript project gets no kit", async () => {
    const folder = ownerProject("wordcount");
    installCalls = 0;
    const { res, id } = await approveFeature(stubServer, "wordcount", WORD_COUNT_REQUEST);
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;
    expect(git(folder, "rev-parse", feature.branch!)).toBe(feature.base_commit!);
    expect(kinds(feature).filter((k) => k.startsWith("screen_kit"))).toEqual([]);
    expect(installCalls).toBe(0);
  }, 120000);

  it("M63zzzzzza-AC4: a Python project with a screen request gets no call and no event", async () => {
    const folder = ownerProject("pyproj", "python");
    installCalls = 0;
    const { res, id } = await approveFeature(stubServer, "pyproj", SCREEN_REQUEST);
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;
    expect(git(folder, "rev-parse", feature.branch!)).toBe(feature.base_commit!);
    expect(kinds(feature).filter((k) => k.startsWith("screen_kit"))).toEqual([]);
    expect(installCalls).toBe(0);
  }, 120000);
});
