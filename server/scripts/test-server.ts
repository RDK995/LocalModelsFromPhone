/**
 * Test-server launcher (FR134). Runs a second, test-only copy of the real server entry point (src/index.ts, from the
 * working tree this script lives in) with its own port, token and data folders, so an automatic end-to-end loop can
 * start, stop and restart it without touching the owner's real server (port 7789, ~/.phone-models/, the launchd job).
 *
 * Usage (from server/):
 *   bun run scripts/test-server.ts <start|stop|restart|status|move-aside> [--home <dir>] [--port <n>] [--real-home <dir>] [--ollama-url <url>]
 *   bun run scripts/test-server.ts move-aside --project <name> [--run-id <id>] [--home <dir>] [--port <n>]
 * Defaults: home ~/.phone-models-test (or PHONE_MODELS_TEST_HOME), port 7799, real home ~/.phone-models.
 * Exit: 0 on success, 1 when the command failed or stop refused.
 *
 * The child gets exactly these PHONE_MODELS_* keys (any other PHONE_MODELS_* in the caller's env is dropped): the
 * port, token, jobs, features, worktrees and projects paths of the test home; the real server's job-model and
 * coding-models files and Ollama URL (read by the child, never written here). `stop` kills only the pid in
 * server.pid, and only after checking its command line is `bun src/index.ts` and that it listens on the test port.
 * `move-aside` (server stopped) moves one project's leftovers (projects.json entry, project folder, features, jobs,
 * their worktrees and its step library) into <home>/moved-aside/<stamp>-<project>/; nothing is deleted. With --run-id
 * it also writes run.json into that folder (the run id and the moved feature and job ids).
 */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";

export const DEFAULT_TEST_PORT = 7799;
export const REAL_SERVER_PORT = 7789;
export const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";
const START_WAIT_MS = 15_000;
const STOP_WAIT_MS = 8_000;
const SERVER_DIR = resolve(import.meta.dir, "..");

export interface TestServerOptions {
  /** Test home; default PHONE_MODELS_TEST_HOME or ~/.phone-models-test. */
  home?: string;
  /** Test port; default 7799. */
  port?: number;
  /** Folder holding the real server's job-model.json and coding-models.json; default ~/.phone-models. */
  realHome?: string;
  /** Ollama URL handed to the child; default the real server's. */
  ollamaUrl?: string;
}

export interface TestServerPaths {
  home: string;
  token: string;
  jobs: string;
  features: string;
  worktrees: string;
  projectsFile: string;
  projectsRoot: string;
  log: string;
  pid: string;
}

export function defaultTestHome(): string {
  return process.env.PHONE_MODELS_TEST_HOME || join(homedir(), ".phone-models-test");
}

export function testServerPaths(home: string): TestServerPaths {
  const h = resolve(home);
  return {
    home: h,
    token: join(h, "token"),
    jobs: join(h, "jobs"),
    features: join(h, "features"),
    worktrees: join(h, "worktrees"),
    projectsFile: join(h, "projects.json"),
    projectsRoot: join(h, "projects"),
    log: join(h, "server.log"),
    pid: join(h, "server.pid"),
  };
}

/** The directories the test server must never use: the real server's data, projects and log folders (plus an injected real home). */
export function protectedDirs(realHome?: string): string[] {
  const dirs = [join(homedir(), ".phone-models"), join(homedir(), "Projects", "ken-code"), join(homedir(), "Library", "Logs", "phone-models")];
  if (realHome) dirs.push(resolve(realHome));
  return dirs;
}

const isInside = (path: string, dir: string) => path === dir || path.startsWith(dir + sep);

/** Throws when any test path equals or lies inside a protected real folder. */
export function assertIsolated(paths: TestServerPaths, realHome?: string): void {
  const all = [paths.home, paths.token, paths.jobs, paths.features, paths.worktrees, paths.projectsFile, paths.projectsRoot, paths.log, paths.pid];
  for (const path of all) {
    if (!isInside(path, paths.home)) throw new Error(`test path ${path} is outside the test home ${paths.home}`);
    for (const dir of protectedDirs(realHome)) {
      if (isInside(path, dir)) throw new Error(`refusing: test path ${path} equals or lies inside the real folder ${dir}`);
    }
  }
}

/** The PHONE_MODELS_* keys the launcher sets for the child. */
export function testServerEnv(opts: TestServerOptions): Record<string, string> {
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  const realHome = resolve(opts.realHome ?? join(homedir(), ".phone-models"));
  return {
    PHONE_MODELS_PORT: String(opts.port ?? DEFAULT_TEST_PORT),
    PHONE_MODELS_TOKEN_FILE: paths.token,
    PHONE_MODELS_JOBS_DIR: paths.jobs,
    PHONE_MODELS_FEATURES_DIR: paths.features,
    PHONE_MODELS_WORKTREES_DIR: paths.worktrees,
    PHONE_MODELS_PROJECTS_FILE: paths.projectsFile,
    PHONE_MODELS_JOB_MODEL_FILE: join(realHome, "job-model.json"),
    PHONE_MODELS_CODING_MODELS_FILE: join(realHome, "coding-models.json"),
    PHONE_MODELS_OLLAMA_URL: opts.ollamaUrl ?? DEFAULT_OLLAMA_URL,
  };
}

function childEnv(opts: TestServerOptions): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !key.startsWith("PHONE_MODELS_")) env[key] = value;
  }
  return { ...env, ...testServerEnv(opts) };
}

/** Makes the test home, its folders, projects.json and (if missing) a fresh 0600 token. Returns the token. */
export function prepareTestHome(opts: TestServerOptions): string {
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  assertIsolated(paths, opts.realHome);
  for (const dir of [paths.home, paths.jobs, paths.features, paths.worktrees, paths.projectsRoot]) mkdirSync(dir, { recursive: true });
  if (!existsSync(paths.token)) {
    writeFileSync(paths.token, randomBytes(32).toString("hex") + "\n", { mode: 0o600 });
    chmodSync(paths.token, 0o600);
  }
  if (!existsSync(paths.projectsFile)) {
    writeFileSync(paths.projectsFile, JSON.stringify({ projects_root: paths.projectsRoot, projects: [] }, null, 2) + "\n");
  }
  return readFileSync(paths.token, "utf8").trim();
}

export function readPid(paths: TestServerPaths): number | undefined {
  if (!existsSync(paths.pid)) return undefined;
  const pid = Number(readFileSync(paths.pid, "utf8").trim());
  return Number.isInteger(pid) && pid > 0 ? pid : undefined;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Conservative liveness for move-aside: a pid we may not signal (EPERM, another user's process) counts as alive. */
export function mayBeAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** True only when `pid` runs `bun src/index.ts` and listens on the test port. */
export function isTestServerProcess(pid: number, port: number): boolean {
  const ps = spawnSync("ps", ["-o", "command=", "-p", String(pid)], { encoding: "utf8" });
  const words = ps.stdout.trim().split(/\s+/);
  if (words.length !== 2 || !/(^|\/)bun$/.test(words[0]) || words[1] !== "src/index.ts") return false;
  const lsof = spawnSync("lsof", ["-nP", "-a", "-p", String(pid), `-iTCP:${port}`, "-sTCP:LISTEN"], { encoding: "utf8" });
  return lsof.status === 0 && lsof.stdout.trim() !== "";
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Checks `check` every 100 ms for at most `ms`; true as soon as it holds. */
async function holdsWithin(check: () => Promise<boolean> | boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  for (;;) {
    if (await check()) return true;
    if (Date.now() >= end) return false;
    await pause(100);
  }
}

async function answers(port: number, token: string): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/v1/jobs`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(2000) });
    return res.status === 200;
  } catch {
    return false;
  }
}

function logTail(path: string): string {
  try {
    return readFileSync(path, "utf8").split("\n").slice(-20).join("\n");
  } catch {
    return "(no log)";
  }
}

export interface StartResult {
  status: "started" | "already_running";
  pid: number;
  port: number;
}

export async function start(opts: TestServerOptions = {}): Promise<StartResult> {
  const port = opts.port ?? DEFAULT_TEST_PORT;
  if (port === REAL_SERVER_PORT) throw new Error(`refusing: port ${REAL_SERVER_PORT} is the real server's port`);
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  assertIsolated(paths, opts.realHome);
  const token = prepareTestHome(opts);
  const recorded = readPid(paths);
  if (recorded !== undefined && isAlive(recorded) && isTestServerProcess(recorded, port)) {
    return { status: "already_running", pid: recorded, port };
  }
  const logFd = openSync(paths.log, "a");
  let pid: number | undefined;
  try {
    const child = spawn(process.execPath, ["src/index.ts"], {
      cwd: SERVER_DIR,
      env: childEnv(opts),
      detached: true,
      stdio: ["ignore", logFd, logFd],
    });
    child.unref();
    pid = child.pid;
  } finally {
    closeSync(logFd);
  }
  if (pid === undefined) throw new Error("could not start the test server process");
  writeFileSync(paths.pid, String(pid) + "\n");
  if (!(await holdsWithin(() => answers(port, token), START_WAIT_MS))) {
    const tail = logTail(paths.log);
    if (isAlive(pid) && isTestServerProcess(pid, port)) process.kill(pid, "SIGTERM");
    throw new Error(`test server did not answer on 127.0.0.1:${port} within ${START_WAIT_MS} ms; log tail:\n${tail}`);
  }
  return { status: "started", pid, port };
}

export interface StopResult {
  status: "stopped" | "not_running" | "refused";
  pid?: number;
  reason?: string;
  endedAt?: number;
}

export async function stop(opts: TestServerOptions = {}): Promise<StopResult> {
  const port = opts.port ?? DEFAULT_TEST_PORT;
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  assertIsolated(paths, opts.realHome);
  const pid = readPid(paths);
  if (pid === undefined) return { status: "not_running", reason: "no pid file" };
  if (!isAlive(pid)) {
    rmSync(paths.pid, { force: true });
    return { status: "not_running", pid, reason: "recorded process is gone" };
  }
  if (!isTestServerProcess(pid, port)) {
    return { status: "refused", pid, reason: `pid ${pid} is not \`bun src/index.ts\` listening on port ${port}; left alone` };
  }
  process.kill(pid, "SIGTERM");
  if (!(await holdsWithin(() => !isAlive(pid), STOP_WAIT_MS))) {
    process.kill(pid, "SIGKILL");
    await holdsWithin(() => !isAlive(pid), STOP_WAIT_MS);
  }
  rmSync(paths.pid, { force: true });
  return { status: "stopped", pid, endedAt: Date.now() };
}

export async function restart(opts: TestServerOptions = {}): Promise<StartResult & { oldEndedAt?: number }> {
  const stopped = await stop(opts);
  if (stopped.status === "refused") throw new Error(stopped.reason);
  return { ...(await start(opts)), oldEndedAt: stopped.endedAt };
}

export function status(opts: TestServerOptions = {}): { running: boolean; pid?: number; port: number; home: string } {
  const port = opts.port ?? DEFAULT_TEST_PORT;
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  const pid = readPid(paths);
  const running = pid !== undefined && isAlive(pid) && isTestServerProcess(pid, port);
  return running ? { running, pid, port, home: paths.home } : { running: false, port, home: paths.home };
}

export type MoveAsideResult =
  | {
      status: "moved";
      folder: string;
      moved: { projectEntry: boolean; projectFolder: boolean; features: string[]; jobs: string[]; worktrees: string[]; stepLibrary: boolean };
      note?: string;
      /** Absolute path of <folder>/run.json; present only when a run id was given. */
      runJson?: string;
    }
  | { status: "nothing_to_move"; reason: string }
  | { status: "refused"; reason: string };

/** Ids (file names without .json) of the files in `dir` whose parsed `project` equals `project`; unreadable files are skipped. */
function filesOfProject(dir: string, project: string): string[] {
  if (!existsSync(dir)) return [];
  const ids: string[] = [];
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".json")) continue;
    try {
      const parsed = JSON.parse(readFileSync(join(dir, file), "utf8"));
      if (parsed && typeof parsed === "object" && parsed.project === project) ids.push(file.slice(0, -".json".length));
    } catch {
      // unreadable or unparseable: left in place
    }
  }
  return ids;
}

/** Moves one project's leftovers in the stopped test server's home into <home>/moved-aside/<stamp>-<project>/. Deletes nothing. */
export function moveAside(opts: TestServerOptions & { project: string; now?: Date; runId?: string }): MoveAsideResult {
  const project = opts.project;
  if (!project || project.includes("/") || project.includes("\\") || project.includes("..")) {
    return { status: "refused", reason: `bad project name ${JSON.stringify(project)}` };
  }
  const runId = opts.runId;
  if (runId && (runId.includes("/") || runId.includes("\\") || runId.includes(".."))) {
    return { status: "refused", reason: `bad run id ${JSON.stringify(runId)}` };
  }
  const paths = testServerPaths(opts.home ?? defaultTestHome());
  try {
    assertIsolated(paths, opts.realHome);
  } catch (error) {
    return { status: "refused", reason: error instanceof Error ? error.message : String(error) };
  }
  const pid = readPid(paths);
  if (pid !== undefined && mayBeAlive(pid)) {
    return { status: "refused", reason: `server.pid names a live process (${pid}); stop the test server first` };
  }

  let file: { projects?: Array<{ name?: string; folder?: string }> } & Record<string, unknown> = {};
  let entry: { name?: string; folder?: string } | undefined;
  if (existsSync(paths.projectsFile)) {
    try {
      file = JSON.parse(readFileSync(paths.projectsFile, "utf8"));
    } catch (error) {
      return { status: "refused", reason: `projects.json is not readable JSON: ${error instanceof Error ? error.message : String(error)}` };
    }
    entry = Array.isArray(file.projects) ? file.projects.find((p) => p && p.name === project) : undefined;
  }
  const folderSrc = join(paths.projectsRoot, project);
  const hasFolder = existsSync(folderSrc);
  const features = filesOfProject(paths.features, project);
  const jobs = filesOfProject(paths.jobs, project);
  // The project's step library (<jobs>/step-library/<project>.json) is moved with its leftovers so a re-run starts clean.
  const stepLibrarySrc = join(paths.jobs, "step-library", `${project}.json`);
  const hasStepLibrary = existsSync(stepLibrarySrc);
  if (!entry && !hasFolder && features.length === 0 && jobs.length === 0 && !hasStepLibrary) {
    return { status: "nothing_to_move", reason: `no entry, folder, feature, job or step library for project ${project} in ${paths.home}` };
  }

  const movedAt = opts.now ?? new Date();
  const stamp = movedAt.toISOString().replace(/[:.]/g, "-");
  const dated = join(paths.home, "moved-aside", `${stamp}-${project}`);
  if (existsSync(dated)) return { status: "refused", reason: `${dated} already exists` };

  mkdirSync(dated, { recursive: true });
  let note: string | undefined;
  if (entry && file.projects) {
    writeFileSync(join(dated, "projects.json-entry.json"), JSON.stringify(entry, null, 2) + "\n");
    file.projects = file.projects.filter((p) => p !== entry);
    writeFileSync(paths.projectsFile, JSON.stringify(file, null, 2) + "\n");
    if (entry.folder && resolve(entry.folder) !== folderSrc) {
      note = `entry folder ${entry.folder} is not ${folderSrc}; left where it is`;
    }
  }
  if (hasFolder) {
    mkdirSync(join(dated, "projects"), { recursive: true });
    renameSync(folderSrc, join(dated, "projects", project));
  }
  const moveFiles = (src: string, name: string, ids: string[]) => {
    if (ids.length === 0) return;
    mkdirSync(join(dated, name), { recursive: true });
    for (const id of ids) renameSync(join(src, `${id}.json`), join(dated, name, `${id}.json`));
  };
  moveFiles(paths.features, "features", features);
  moveFiles(paths.jobs, "jobs", jobs);
  if (hasStepLibrary) {
    mkdirSync(join(dated, "step-library"), { recursive: true });
    renameSync(stepLibrarySrc, join(dated, "step-library", `${project}.json`));
  }
  const worktrees: string[] = [];
  for (const id of jobs) {
    const wt = join(paths.worktrees, id);
    if (!existsSync(wt)) continue;
    mkdirSync(join(dated, "worktrees"), { recursive: true });
    renameSync(wt, join(dated, "worktrees", id));
    worktrees.push(id);
  }
  let runJson: string | undefined;
  if (runId) {
    runJson = join(dated, "run.json");
    writeFileSync(runJson, JSON.stringify({ run_id: runId, feature_ids: features, job_ids: jobs, moved_at: movedAt.toISOString() }, null, 2) + "\n");
  }
  return {
    status: "moved",
    folder: dated,
    moved: { projectEntry: entry !== undefined, projectFolder: hasFolder, features, jobs, worktrees, stepLibrary: hasStepLibrary },
    ...(note ? { note } : {}),
    ...(runJson ? { runJson } : {}),
  };
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const command = process.argv[2];
    const opts: TestServerOptions = {
      home: arg("--home"),
      port: arg("--port") ? Number(arg("--port")) : undefined,
      realHome: arg("--real-home"),
      ollamaUrl: arg("--ollama-url"),
    };
    if (command === "start") {
      const r = await start(opts);
      console.log(`${r.status}: pid ${r.pid}, port ${r.port}`);
    } else if (command === "stop") {
      const r = await stop(opts);
      console.log(`${r.status}${r.pid ? ` (pid ${r.pid})` : ""}${r.reason ? `: ${r.reason}` : ""}`);
      if (r.status === "refused") process.exit(1);
    } else if (command === "restart") {
      const r = await restart(opts);
      console.log(`restarted: pid ${r.pid}, port ${r.port}`);
    } else if (command === "status") {
      const s = status(opts);
      console.log(s.running ? `running: pid ${s.pid}, port ${s.port}, home ${s.home}` : `not running: port ${s.port}, home ${s.home}`);
    } else if (command === "move-aside") {
      const runId = arg("--run-id");
      const r = moveAside({ ...opts, project: arg("--project") ?? "", runId });
      if (r.status === "moved") {
        const m = r.moved;
        console.log(
          `moved: ${r.folder} (${m.projectEntry ? "entry" : "no entry"}, ${m.projectFolder ? "folder" : "no folder"}, ${m.features.length} features, ${m.jobs.length} jobs, ${m.worktrees.length} worktrees${m.stepLibrary ? ", step library" : ""})${r.note ? `; ${r.note}` : ""}${r.runJson ? `; run.json ${runId}` : ""}`,
        );
      } else if (r.status === "nothing_to_move") {
        console.log(`nothing to move: ${r.reason}`);
      } else {
        console.log(`refused: ${r.reason}`);
        process.exit(1);
      }
    } else {
      throw new Error("usage: test-server.ts <start|stop|restart|status|move-aside> [--home <dir>] [--port <n>] [--real-home <dir>] [--ollama-url <url>] [--project <name>] [--run-id <id>]");
    }
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
