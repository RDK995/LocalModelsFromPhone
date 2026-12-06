/**
 * Live isolation check (M63zi, FR134, AC132): proves on this Mac that the test server (scripts/test-server.ts, default
 * home ~/.phone-models-test, default port) does not touch the owner's real server (127.0.0.1:7789, launchd job
 * com.harness.server, data in ~/.phone-models/).
 *
 * Usage (from server/): bun scripts/test-server-live-check.ts
 * Exit: 0 only when every check passes; 1 on any failure; 2 when the real server is BUSY (nothing was started).
 * Evidence: <repo>/.harness/evidence/M63zi/{live-check.json,requests.log,report.md,server.log}.
 *
 * The real server is only ever reached through realGet(), which throws for any method other than GET. It is never
 * restarted, stopped or written to; launchctl is used read-only (`launchctl list`).
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { DEFAULT_TEST_PORT, REAL_SERVER_PORT, defaultTestHome, restart, start, stop, testServerPaths } from "./test-server";

const REAL_HOME = join(homedir(), ".phone-models");
const REAL_BASE = `http://127.0.0.1:${REAL_SERVER_PORT}`;
const EVIDENCE_DIR = resolve(import.meta.dir, "..", "..", ".harness", "evidence", "M63zi");
const STOP_RETRY_MS = 5 * 60_000;

/** Every request the script sends: "<ISO time> <METHOD> <URL> <status|error>". */
export const requestLog: string[] = [];

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** sha256 of every file under `dir` (recursive), keyed by path relative to `dir`. A missing dir gives {}. */
export function fingerprintDir(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (current: string, prefix: string) => {
    if (!existsSync(current)) return;
    for (const name of readdirSync(current).sort()) {
      const full = join(current, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      if (statSync(full).isDirectory()) walk(full, rel);
      else out[rel] = sha(full);
    }
  };
  walk(dir, "");
  return out;
}

/** sha256 of the sorted top-level names in `dir` (names only, not contents). A missing dir lists as empty. */
export function fingerprintListing(dir: string): string {
  const names = existsSync(dir) ? readdirSync(dir).sort() : [];
  return createHash("sha256").update(names.join("\n")).digest("hex");
}

async function logged(method: string, url: string, init: RequestInit): Promise<Response> {
  const at = new Date().toISOString();
  try {
    const res = await fetch(url, { ...init, method, signal: AbortSignal.timeout(30_000) });
    requestLog.push(`${at} ${method} ${url} ${res.status}`);
    return res;
  } catch (error) {
    requestLog.push(`${at} ${method} ${url} error: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

/** The only way this script talks to the real server. Any method other than GET throws before a request is made. */
export async function realGet(path: string, token: string, init: { method?: string } = {}): Promise<Response> {
  if ((init.method ?? "GET") !== "GET") throw new Error(`refusing: only GET may be sent to the real server (got ${init.method})`);
  return logged("GET", `${REAL_BASE}${path}`, { headers: { authorization: `Bearer ${token}` } });
}

async function testCall(port: number, token: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
  if (port === REAL_SERVER_PORT) throw new Error("testCall must never target the real server's port");
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await logged(method, `http://127.0.0.1:${port}${path}`, { headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch {}
  return { status: res.status, body: parsed };
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function realServerProcess(): { pid: number | null; startedAt: string | null } {
  const out = spawnSync("launchctl", ["list", "com.harness.server"], { encoding: "utf8" }).stdout;
  const m = /"PID"\s*=\s*(\d+);/.exec(out);
  if (!m) return { pid: null, startedAt: null };
  const pid = Number(m[1]);
  const ps = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim();
  return { pid, startedAt: ps || null };
}

function realProjectsRoot(): string {
  try {
    const raw = JSON.parse(readFileSync(join(REAL_HOME, "projects.json"), "utf8"));
    if (typeof raw.projects_root === "string") return raw.projects_root;
  } catch {}
  return join(homedir(), "Projects", "ken-code");
}

function realFingerprints() {
  return {
    jobs: fingerprintDir(join(REAL_HOME, "jobs")),
    features: fingerprintDir(join(REAL_HOME, "features")),
    projects_json: existsSync(join(REAL_HOME, "projects.json")) ? sha(join(REAL_HOME, "projects.json")) : null,
    projects_root_listing: fingerprintListing(realProjectsRoot()),
    worktrees_listing: fingerprintListing(join(REAL_HOME, "worktrees")),
  };
}

interface Check {
  name: string;
  pass: boolean;
  detail: string;
}

const BUSY_JOB_STATES = ["running", "queued", "clarifying"];
const BUSY_FEATURE_STATES = ["asking", "planning"];

/**
 * Busy rule (owner decision 2026-11-06, "Waiting isn't busy"): the real server is busy only when something is actually
 * running or queued. Returns descriptions of what is busy; empty means not busy.
 */
export function isRealServerBusy(jobs: { id: string; state: string }[], features: { id: string; state: string; waiting_for_mac?: boolean }[]): string[] {
  const busy: string[] = [];
  for (const j of jobs) if (BUSY_JOB_STATES.includes(j.state)) busy.push(`job ${j.id} (${j.state})`);
  for (const f of features) {
    if (BUSY_FEATURE_STATES.includes(f.state)) busy.push(`feature ${f.id} (${f.state})`);
    else if (f.waiting_for_mac === true) busy.push(`feature ${f.id} (${f.state}, waiting_for_mac)`);
  }
  return busy;
}

async function run(): Promise<number> {
  const checks: Check[] = [];
  const check = (name: string, pass: boolean, detail: string) => checks.push({ name, pass, detail });
  const record: Record<string, unknown> = { started_at: new Date().toISOString(), test_port: DEFAULT_TEST_PORT };
  const realToken = readFileSync(join(REAL_HOME, "token"), "utf8").trim();
  const testHome = defaultTestHome();
  const paths = testServerPaths(testHome);

  // Step 1: before.
  const beforeProc = realServerProcess();
  const beforeFp = realFingerprints();
  const beforeJobs = await (await realGet("/v1/jobs", realToken)).json();
  const beforeFeatures = await (await realGet("/v1/features", realToken)).json();
  Object.assign(record, { real_before: { process: beforeProc, fingerprints: beforeFp, jobs: beforeJobs, features: beforeFeatures } });
  const busy = isRealServerBusy(beforeJobs.jobs ?? [], beforeFeatures.features ?? []);
  if (busy.length > 0 || beforeProc.pid === null) {
    const why = beforeProc.pid === null ? "real server pid not found" : `BUSY: ${busy.join("; ")}`;
    console.error(why);
    record.busy = why;
    writeEvidence(record, checks, why);
    return 2;
  }

  try {
    // Step 2: start the test server on a clean home.
    if (testHome !== join(homedir(), ".phone-models-test")) throw new Error(`refusing to reset ${testHome}: not <homedir>/.phone-models-test`);
    await stop();
    rmSync(testHome, { recursive: true, force: true });
    await start();
    const testToken = readFileSync(paths.token, "utf8").trim();
    const empty = {
      jobs: (await testCall(DEFAULT_TEST_PORT, testToken, "GET", "/v1/jobs")).body.jobs,
      features: (await testCall(DEFAULT_TEST_PORT, testToken, "GET", "/v1/features")).body.features,
      projects: (await testCall(DEFAULT_TEST_PORT, testToken, "GET", "/v1/projects")).body.projects,
    };
    check("test server starts empty (no jobs, features or projects)", Object.values(empty).every((v) => Array.isArray(v) && v.length === 0), JSON.stringify(empty));
    const wrongToken = await testCall(DEFAULT_TEST_PORT, realToken, "GET", "/v1/jobs");
    check("real token is refused by the test server", wrongToken.status === 401 || wrongToken.status === 403, `status ${wrongToken.status}`);
    check("test token differs from real token", testToken !== realToken, "compared");

    // Step 3: project, feature, stop feature, on the test server only.
    const projectName = `m63zi-check-${Date.now()}`;
    const created = await testCall(DEFAULT_TEST_PORT, testToken, "POST", "/v1/projects", { name: projectName, language: "typescript" });
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      const list = await testCall(DEFAULT_TEST_PORT, testToken, "GET", "/v1/projects");
      ready = (list.body.projects ?? []).some((p: any) => p.name === projectName && p.state === "ready");
      if (!ready) await pause(1000);
    }
    check("new TypeScript project created and ready on the test server", created.status === 201 && ready, `create status ${created.status}, ready ${ready}`);
    const feature = await testCall(DEFAULT_TEST_PORT, testToken, "POST", "/v1/features", { project: projectName, description: "Add a hello function that returns the word hello." });
    const featureId: string | undefined = feature.body?.id;
    check("feature asked for on the test project", feature.status === 201 && !!featureId, `status ${feature.status}, id ${featureId}`);
    let finalState = "unknown";
    let stopped = false;
    const until = Date.now() + STOP_RETRY_MS;
    for (; featureId && Date.now() < until; ) {
      const res = await testCall(DEFAULT_TEST_PORT, testToken, "POST", `/v1/features/${featureId}/stop`, {});
      if (res.status === 200) {
        finalState = res.body.state;
        stopped = finalState === "stopped";
        break;
      }
      const cur = await testCall(DEFAULT_TEST_PORT, testToken, "GET", `/v1/features/${featureId}`);
      finalState = cur.body?.state ?? finalState;
      if (finalState === "stopped") {
        stopped = true;
        break;
      }
      await pause(5000);
    }
    check("feature stopped on the test server", stopped, `final state ${finalState}`);
    Object.assign(record, { test: { project: projectName, feature_id: featureId, feature_final_state: finalState } });

    // Step 4: restart; its own data persisted.
    await restart();
    const afterRestart = await testCall(DEFAULT_TEST_PORT, testToken, "GET", "/v1/features");
    const listed = (afterRestart.body.features ?? []).some((f: any) => f.id === featureId);
    check("test server serves again after restart and still lists the feature", afterRestart.status === 200 && listed, `status ${afterRestart.status}, listed ${listed}`);
    await stop();

    // Step 5: after.
    const afterProc = realServerProcess();
    const afterFp = realFingerprints();
    const afterFeatures = await (await realGet("/v1/features", realToken)).json();
    Object.assign(record, { real_after: { process: afterProc, fingerprints: afterFp, features: afterFeatures } });
    check("test feature id is not on the real server", !!featureId && !(afterFeatures.features ?? []).some((f: any) => f.id === featureId), `id ${featureId}`);
    check("real data fingerprints byte-identical before and after", JSON.stringify(beforeFp) === JSON.stringify(afterFp), "jobs, features, projects.json, projects root listing, worktrees listing");
    check("real server pid and start time unchanged", beforeProc.pid === afterProc.pid && beforeProc.startedAt === afterProc.startedAt, `before ${JSON.stringify(beforeProc)} after ${JSON.stringify(afterProc)}`);
    const real = requestLog.filter((l) => l.includes(`127.0.0.1:${REAL_SERVER_PORT}/`));
    check("every request to port 7789 was a GET", real.length > 0 && real.every((l) => l.split(" ")[1] === "GET"), `${real.length} requests`);
  } catch (error) {
    check("script ran without error", false, error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    const s = await stop();
    record.test_server_final = s.status;
  }
  const exit = checks.every((c) => c.pass) ? 0 : 1;
  writeEvidence(record, checks, exit === 0 ? "PASS" : "FAIL");
  return exit;
}

function writeEvidence(record: Record<string, unknown>, checks: Check[], verdict: string): void {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  record.finished_at = new Date().toISOString();
  record.checks = checks;
  record.verdict = verdict;
  writeFileSync(join(EVIDENCE_DIR, "live-check.json"), JSON.stringify(record, null, 2) + "\n");
  writeFileSync(join(EVIDENCE_DIR, "requests.log"), requestLog.join("\n") + "\n");
  const lines = [
    "# M63zi live isolation check",
    "",
    `Result: ${verdict}`,
    "",
    "The test server (own port, token and folders) was started, used and restarted. The owner's real server was only read with GET requests.",
    "",
    ...checks.map((c) => `- ${c.pass ? "PASS" : "FAIL"}: ${c.name} (${c.detail})`),
    "",
  ];
  writeFileSync(join(EVIDENCE_DIR, "report.md"), lines.join("\n"));
  const log = testServerPaths(defaultTestHome()).log;
  if (existsSync(log)) copyFileSync(log, join(EVIDENCE_DIR, "server.log"));
}

if (import.meta.main) {
  const code = await run();
  console.log(code === 0 ? "PASS" : code === 2 ? "BUSY" : "FAIL");
  process.exit(code);
}
