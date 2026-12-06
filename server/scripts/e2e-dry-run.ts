/**
 * Dry run of the automatic end-to-end loop (FR137, M63zl-AC3). With a STUBBED model (e2e-stub-model.ts) and a freshly started test
 * server on a free loopback port with temporary homes, it runs the first two features of .harness/e2e/test-features.json in turn
 * through the runner's command line: the first to a PASS, the second to a planted FAIL (the stub gives no usable scenario proposal,
 * so the server sets the job stuck). Each run folder is written under the output folder, and the output folder's round-log.md
 * gets one entry per run (round-log helper). It passes no --real-url, so nothing is sent to the owner's real server, and it never
 * edits the real round log.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-dry-run.ts [--out-dir <folder>]
 * Default output folder: <repo root>/.harness/evidence/e2e/dry-run/. Exit 0 when it got exactly one pass then one fail; else 1.
 *
 * With --clean-rerun (FR137 amended, AC137) it instead runs the first feature to a pass, stops the test server, runs the
 * move-aside command for that feature's project, starts the server again and runs the same feature a second time. Exit 0 only when
 * both runs pass, the second created its project without a 409 and the moved-aside folder is kept. Default output folder:
 * <repo root>/.harness/evidence/e2e/dry-run-clean-rerun/ (it also holds moved-aside.md).
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { appendRun, createRoundLog } from "./e2e-round-log";
import { featureFromFile, newRunId } from "./e2e-runner";
import { FAKE_REVIEW_MODEL, startStubModel, STUB_JOB_MODEL } from "./e2e-stub-model";
import { start, stop, testServerPaths, type TestServerOptions } from "./test-server";

const SERVER_DIR = resolve(import.meta.dir, "..");
const REPO_ROOT = resolve(SERVER_DIR, "..");
const FEATURES_FILE = join(REPO_ROOT, ".harness", "e2e", "test-features.json");
/** The first two features of the file, in turn: the first passes, the second has the planted failure. */
const PLAN: Array<{ index: number; planted: boolean }> = [
  { index: 0, planted: false },
  { index: 1, planted: true },
];
const RUN_MAX_MS = 15 * 60 * 1000;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("x") });
  const port = probe.port as number;
  probe.stop(true);
  return port;
}

/** The runner's command line, as the routine starts it but without --real-url; returns its exit code and printed line. */
function runRunner(args: string[]): Promise<{ code: number; line: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, ["scripts/e2e-runner.ts", ...args], { cwd: SERVER_DIR, stdio: ["ignore", "pipe", "pipe"] });
    let text = "";
    child.stdout.on("data", (d) => (text += d));
    child.stderr.on("data", (d) => (text += d));
    child.on("close", (code) => done({ code: code ?? -1, line: text.trim().split("\n").pop() ?? "" }));
  });
}

/** The reason in the runner's one line: "PASS <name> (feature <id>): <reason>". */
const reasonOf = (line: string) => (line.includes("): ") ? line.slice(line.indexOf("): ") + 3) : line.replace(/^(PASS|FAIL) [^:]*: ?/, ""));

/** Null when the dry run got exactly one pass then one fail; otherwise the plain message it exits 1 with. */
export function dryRunVerdict(outcomes: ReadonlyArray<"pass" | "fail">): string | null {
  if (outcomes.length === 2 && outcomes[0] === "pass" && outcomes[1] === "fail") return null;
  return `The dry run did not go as planned: it wanted one pass then one fail, and got ${outcomes.length > 0 ? outcomes.join(", then ") : "no runs"}.`;
}

/** Null when the clean re-run got two passes, no 409 in any reason and the moved-aside folder kept; otherwise the plain message it exits 1 with. */
export function cleanRerunVerdict(outcomes: ReadonlyArray<"pass" | "fail">, reasons: ReadonlyArray<string>, movedKept: boolean): string | null {
  const prefix = "The clean re-run dry run did not go as planned: ";
  if (outcomes.length !== 2 || outcomes[0] !== "pass" || outcomes[1] !== "pass") {
    return `${prefix}it wanted two passes, and got ${outcomes.length > 0 ? outcomes.join(", then ") : "no runs"}.`;
  }
  if (reasons.some((r) => r.includes("409"))) return `${prefix}a run met a 409, so the second run could not make its project afresh.`;
  if (!movedKept) return `${prefix}the moved-aside folder was not kept.`;
  return null;
}

/** Every file and folder under a folder, relative to it, sorted. */
function listUnder(root: string, dir = root): string[] {
  const found: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    found.push(relative(root, full));
    // A git folder's insides (hundreds of files) are left out; the folder itself is listed.
    if (e.isDirectory() && e.name !== ".git") found.push(...listUnder(root, full));
  }
  return found.sort();
}

/** The move-aside command line, as the routine runs it; returns its exit code and printed line. */
function runMoveAside(project: string, opts: TestServerOptions): Promise<{ code: number; line: string }> {
  return new Promise((done) => {
    const child = spawn(
      process.execPath,
      ["run", "scripts/test-server.ts", "move-aside", "--project", project, "--home", opts.home as string, "--port", String(opts.port)],
      { cwd: SERVER_DIR, stdio: ["ignore", "pipe", "pipe"] },
    );
    let text = "";
    child.stdout.on("data", (d) => (text += d));
    child.stderr.on("data", (d) => (text += d));
    child.on("close", (code) => done({ code: code ?? -1, line: text.trim().split("\n").pop() ?? "" }));
  });
}

async function mainCleanRerun(): Promise<void> {
  process.env.KEN_CODE_KITS_DIR ??= join(SERVER_DIR, "fixtures", "greeting-kits");
  const outDir = resolve(arg("--out-dir") ?? join(REPO_ROOT, ".harness", "evidence", "e2e", "dry-run-clean-rerun"));
  const base = mkdtempSync(join(tmpdir(), "e2e-dry-run-"));
  const realHome = join(base, "real-phone-models");
  const testHome = join(base, "test-home");
  mkdirSync(realHome, { recursive: true });
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: STUB_JOB_MODEL, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [STUB_JOB_MODEL], suggested: STUB_JOB_MODEL }));
  const stub = startStubModel();
  const opts: TestServerOptions = { home: testHome, port: await freePort(), realHome, ollamaUrl: stub.url };
  let serverRunning = false;
  const outcomes: Array<"pass" | "fail"> = [];
  const reasons: string[] = [];
  let movedKept = false;
  let problem: string | null = null;
  try {
    await start(opts);
    serverRunning = true;
    mkdirSync(outDir, { recursive: true });
    const logPath = join(outDir, "round-log.md");
    createRoundLog(logPath);
    const name = (JSON.parse(readFileSync(FEATURES_FILE, "utf8")).features as Array<{ name: string }>)[0].name;
    featureFromFile(FEATURES_FILE, name);
    const runOnce = async (round: number) => {
      const runId = newRunId();
      const runDir = join(outDir, runId);
      const commit = execFileSync("git", ["-C", REPO_ROOT, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
      stub.begin(false);
      const { code, line } = await runRunner([
        "--base-url", `http://127.0.0.1:${opts.port}`,
        "--token-file", testServerPaths(testHome).token,
        "--features", FEATURES_FILE,
        "--name", name,
        "--poll-ms", "50",
        "--max-ms", String(RUN_MAX_MS),
        "--out-dir", runDir,
      ]);
      const result = code === 0 ? "pass" : "fail";
      outcomes.push(result);
      reasons.push(reasonOf(line));
      const rel = relative(REPO_ROOT, runDir);
      appendRun(logPath, {
        round,
        feature: name,
        runId,
        runFolder: (rel.startsWith("..") || isAbsolute(rel) ? runDir : rel) + "/",
        codeCommit: commit,
        result,
        reason: reasonOf(line),
        date: new Date().toISOString(),
      });
      console.log(line);
      return result;
    };
    if ((await runOnce(0)) === "pass") {
      await stop(opts);
      serverRunning = false;
      const moved = await runMoveAside(name, opts);
      console.log(moved.line);
      const folder = /^moved: (.*?) \(/.exec(moved.line)?.[1];
      if (moved.code !== 0 || !moved.line.startsWith("moved: ") || !folder) {
        problem = `the move-aside command did not move the leftovers (exit ${moved.code}: ${moved.line}).`;
      } else {
        await start(opts);
        serverRunning = true;
        await runOnce(1);
        movedKept = existsSync(folder);
        writeFileSync(
          join(outDir, "moved-aside.md"),
          `# Moved aside\n\n${moved.line}\n\nKept: ${movedKept ? "yes" : "no"}\n\nEvery file and folder under the moved-aside folder:\n\n${movedKept ? listUnder(folder).map((f) => `- ${f}`).join("\n") : "(folder missing)"}\n`,
        );
      }
    }
  } finally {
    if (serverRunning) {
      try {
        await stop(opts);
      } catch {
        // nothing to stop
      }
    }
    stub.stop();
    rmSync(base, { recursive: true, force: true });
  }
  const failure = problem ? `The clean re-run dry run did not go as planned: ${problem}` : cleanRerunVerdict(outcomes, reasons, movedKept);
  if (failure) {
    console.error(failure);
    process.exit(1);
  }
  console.log(`The clean re-run dry run went as planned: two passes, no 409, moved-aside folder kept. Round log: ${join(outDir, "round-log.md")}; moved-aside: ${join(outDir, "moved-aside.md")}`);
}

async function main(): Promise<void> {
  /**
   * The stub's replies are written for the greeting starter kits the server tests use (they hold the step the stub's checks name),
   * so the test server is started with these kits, as bun test does, not the real ones.
   */
  process.env.KEN_CODE_KITS_DIR ??= join(SERVER_DIR, "fixtures", "greeting-kits");
  const outDir = resolve(arg("--out-dir") ?? join(REPO_ROOT, ".harness", "evidence", "e2e", "dry-run"));
  const base = mkdtempSync(join(tmpdir(), "e2e-dry-run-"));
  const realHome = join(base, "real-phone-models");
  const testHome = join(base, "test-home");
  mkdirSync(realHome, { recursive: true });
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: STUB_JOB_MODEL, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [STUB_JOB_MODEL], suggested: STUB_JOB_MODEL }));
  const stub = startStubModel();
  const opts: TestServerOptions = { home: testHome, port: await freePort(), realHome, ollamaUrl: stub.url };
  let serverStarted = false;
  const outcomes: Array<"pass" | "fail"> = [];
  try {
    await start(opts);
    serverStarted = true;
    mkdirSync(outDir, { recursive: true });
    const logPath = join(outDir, "round-log.md");
    createRoundLog(logPath);
    const names = (JSON.parse(readFileSync(FEATURES_FILE, "utf8")).features as Array<{ name: string }>).map((f) => f.name);
    for (const step of PLAN) {
      const name = names[step.index];
      featureFromFile(FEATURES_FILE, name);
      const runId = newRunId();
      const runDir = join(outDir, runId);
      const commit = execFileSync("git", ["-C", REPO_ROOT, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
      stub.begin(step.planted);
      const { code, line } = await runRunner([
        "--base-url", `http://127.0.0.1:${opts.port}`,
        "--token-file", testServerPaths(testHome).token,
        "--features", FEATURES_FILE,
        "--name", name,
        "--poll-ms", "50",
        "--max-ms", String(RUN_MAX_MS),
        "--out-dir", runDir,
      ]);
      const result = code === 0 ? "pass" : "fail";
      outcomes.push(result);
      const rel = relative(REPO_ROOT, runDir);
      appendRun(logPath, {
        round: 0,
        feature: name,
        runId,
        runFolder: (rel.startsWith("..") || isAbsolute(rel) ? runDir : rel) + "/",
        codeCommit: commit,
        result,
        reason: reasonOf(line),
        date: new Date().toISOString(),
      });
      console.log(line);
      if (result === "fail" && !step.planted) break;
    }
  } finally {
    if (serverStarted) {
      try {
        await stop(opts);
      } catch {
        // nothing to stop
      }
    }
    stub.stop();
    rmSync(base, { recursive: true, force: true });
  }
  const failure = dryRunVerdict(outcomes);
  if (failure) {
    console.error(failure);
    process.exit(1);
  }
  console.log(`The dry run went as planned: one pass, then one planted fail. Round log: ${join(outDir, "round-log.md")}`);
}

if (import.meta.main) {
  try {
    await (process.argv.includes("--clean-rerun") ? mainCleanRerun() : main());
  } catch (error) {
    console.error(`The dry run stopped: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
