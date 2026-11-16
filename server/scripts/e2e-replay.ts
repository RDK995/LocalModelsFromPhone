/**
 * FR244 (2): the known-good replay. Starts its OWN test server (free loopback port, never 7789 or 7799, fresh temp homes) on a
 * scripted model that hands back saved replies by step (e2e-scripted-model.ts), drives one feature through the e2e runner
 * (in-process runFeature, no real-server option so nothing reaches 127.0.0.1:7789), then lists every refusal a server gate made
 * and writes replay.json / replay.md.
 *
 * Usage (from server/):
 *   bun scripts/e2e-replay.ts --feature <name> [--known-good <dir>] [--out-dir <folder>] [--max-ms <n>] [--plant-refusal]
 * --plant-refusal (or env E2E_REPLAY_PLANT_REFUSAL=1) is test-only: it puts a `bun` shim first on the test server's PATH that refuses
 * every `bun test` run in a folder that already holds non-test source under src/ (the green check), so the replay must fail and list it.
 * Defaults: known-good <repo>/.harness/e2e/known-good/<name>/; out <repo>/.harness/evidence/e2e/replay-<run id>/; max 15 minutes.
 * Prints one final line "PASS <feature>: <reason>" or "FAIL <feature>: <reason>"; exit 0 on pass, 1 on fail.
 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { featureFromFile, newRunId, runFeature } from "./e2e-runner";
import { FAKE_REVIEW_MODEL, loadKnownGood, startScriptedModel, STUB_JOB_MODEL, type ReplayFailure, type ScriptedRequest } from "./e2e-scripted-model";
import { REAL_SERVER_PORT, DEFAULT_TEST_PORT, start, stop, testServerPaths, type TestServerOptions } from "./test-server";

const SERVER_DIR = resolve(import.meta.dir, "..");
const REPO_ROOT = resolve(SERVER_DIR, "..");
const FEATURES_FILE = join(REPO_ROOT, ".harness", "e2e", "test-features.json");
/** AC243: the replay's time bound. */
const DEFAULT_MAX_MS = 15 * 60 * 1000;

export interface Refusal {
  /** The gate / event name. */
  gate: string;
  /** The scripted-model step last served at or before the event; "unknown" when none. */
  step: string;
  /** The server's own reason text, verbatim. */
  reason: string;
  job?: string;
  task?: number;
  at?: string;
}

/**
 * Job event kinds in which a server gate refused a model reply (all emitted in server/src/jobs/jobs.ts by job.events.push):
 * plan_rejected, proposal_rejected, step_definitions_rejected, red_test_send_back, red_no_test_change, red_test_isolation_clash,
 * red_test_scenarios_clash, checks_sent_back, checks_sent_back_untestable, step_definitions_sent_back, library_step_refused_by_code,
 * check_failed, off_limits_block.
 */
const REFUSAL_KINDS = new Set([
  "plan_rejected",
  "proposal_rejected",
  "step_definitions_rejected",
  "red_test_send_back",
  "red_no_test_change",
  "red_test_isolation_clash",
  "red_test_scenarios_clash",
  "checks_sent_back",
  "checks_sent_back_untestable",
  "step_definitions_sent_back",
  "library_step_refused_by_code",
  "check_failed",
  "off_limits_block",
]);
/** Kinds that record a verdict either way: a refusal unless the detail says it passed (red_gate, scenario_review, step_definition_review). */
const VERDICT_KINDS = new Set(["red_gate", "scenario_review", "step_definition_review"]);
const PASSED_DETAIL = /(^|: )passed\s*$/;

/** The step of the last request served at or before `at`; "unknown" when none. */
function stepAt(at: string | undefined, requests: ReadonlyArray<ScriptedRequest>): string {
  const t = at ? Date.parse(at) : NaN;
  let step = "unknown";
  if (Number.isNaN(t)) return step;
  for (const r of requests) {
    if (Date.parse(r.at) <= t && r.step) step = r.step;
  }
  return step;
}

/** Every refusal event in the job / feature records (id, record), in record order then event order. */
export function refusalsFrom(records: Iterable<[string, unknown]>, requests: ReadonlyArray<ScriptedRequest>): Refusal[] {
  return [...records].flatMap(([id, record]) => {
    const events: unknown = (record as any)?.events;
    if (!Array.isArray(events)) return [];
    return events
      .filter((e) => REFUSAL_KINDS.has(e?.kind) || (VERDICT_KINDS.has(e?.kind) && !PASSED_DETAIL.test(String(e.detail ?? "").split("\n")[0]!)))
      .map((e) => {
        const reason = typeof e.detail === "string" ? e.detail : "";
        const task = /^task (\d+)\b/.exec(reason);
        return {
          gate: String(e.kind),
          step: stepAt(e.at, requests),
          reason,
          job: id,
          ...(task ? { task: Number(task[1]) } : {}),
          at: e.at,
        } as Refusal;
      });
  });
}

export interface VerdictInput {
  runner: { pass: boolean; reason: string };
  featureState?: string;
  refusals: ReadonlyArray<Pick<Refusal, "gate" | "step" | "reason">>;
  modelFailures: ReadonlyArray<Pick<ReplayFailure, "kind" | "keys"> & { step?: string }>;
}

/** PASS only when the runner passed, the feature ended done, no gate refused a reply and the scripted model had no failures. */
export function replayVerdict(input: VerdictInput): { pass: boolean; reason: string } {
  if (input.refusals.length > 0) {
    const r = input.refusals[0]!;
    const more = input.refusals.length > 1 ? ` (and ${input.refusals.length - 1} more)` : "";
    return { pass: false, reason: `a gate refused a saved reply: gate ${r.gate}, step ${r.step}, reason ${r.reason.split("\n")[0]}${more}` };
  }
  if (!input.runner.pass) return { pass: false, reason: `the runner did not pass: ${input.runner.reason}` };
  if (input.featureState !== "done") return { pass: false, reason: `the feature did not end done (state ${input.featureState ?? "unknown"})` };
  if (input.modelFailures.length > 0) {
    const f = input.modelFailures[0]!;
    const more = input.modelFailures.length > 1 ? ` (and ${input.modelFailures.length - 1} more)` : "";
    return { pass: false, reason: `the scripted model failed: ${f.kind} ${f.step ? `step ${f.step}` : `keys "${f.keys}"`}${more}` };
  }
  return { pass: true, reason: "the feature reached done with no refusal and no scripted-model failure" };
}

export interface ReplayResult {
  feature: string;
  pass: boolean;
  reason: string;
  durationMs: number;
  port: number;
  refusals: Refusal[];
  modelFailures: ReplayFailure[];
  remaining: Record<string, number>;
  runner: { pass: boolean; reason: string; featureId?: string };
}

export function writeReplayResult(outDir: string, result: ReplayResult): void {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "replay.json"), JSON.stringify(result, null, 2) + "\n");
  const unused = Object.entries(result.remaining).filter(([, n]) => n > 0);
  const md = [
    `${result.pass ? "PASS" : "FAIL"} ${result.feature}: ${result.reason}`,
    `duration ${(result.durationMs / 1000).toFixed(1)} s, test server port ${result.port}`,
    "",
    ...(result.refusals.length > 0 ? result.refusals.map((r) => `gate ${r.gate} | step ${r.step} | reason ${r.reason.replace(/\n/g, " / ")}`) : ["no refusals"]),
    "",
    ...(result.modelFailures.length > 0 ? result.modelFailures.map((f) => `model failure ${f.kind}${f.step ? ` | step ${f.step}` : ""} | keys ${f.keys} | ${f.detail}`) : ["no model failures"]),
    "",
    ...(unused.length > 0 ? unused.map(([s, n]) => `unused replies: step ${s} | ${n}`) : ["no unused replies"]),
    "",
  ].join("\n");
  writeFileSync(join(outDir, "replay.md"), md);
}

/**
 * Stop at once on the first scripted-model failure: resolves with the run's own result, or with { failure } as soon as `failed`
 * settles first (the run is then left to fail on its own when the test server stops).
 */
export async function untilFirstFailure<T>(run: Promise<T>, failed: Promise<ReplayFailure>): Promise<{ run: T } | { failure: ReplayFailure }> {
  return Promise.race([run.then((r) => ({ run: r })), failed.then((failure) => ({ failure }))]);
}

/** Job records and feature records straight from the test server (used when the run stops early and wrote no run folder). */
async function serverRecords(baseUrl: string, token: string): Promise<{ records: Array<[string, unknown]>; feature: any }> {
  const get = async (path: string): Promise<any> => {
    try {
      const res = await fetch(`${baseUrl}${path}`, { headers: { authorization: `Bearer ${token}` } });
      return res.ok ? await res.json() : undefined;
    } catch {
      return undefined;
    }
  };
  const records: Array<[string, unknown]> = [];
  const listed = await get("/v1/jobs");
  for (const j of (listed?.jobs ?? []) as Array<{ id: string }>) {
    const job = await get(`/v1/jobs/${j.id}`);
    if (job) records.push([j.id, job]);
  }
  let feature: any;
  const features = await get("/v1/features");
  for (const f of (features?.features ?? []) as Array<{ id: string }>) {
    feature = (await get(`/v1/features/${f.id}`)) ?? feature;
    if (feature) records.push([`feature ${f.id}`, feature]);
  }
  return { records, feature };
}

async function probePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("x") });
  const port = probe.port as number;
  probe.stop(true);
  return port;
}

/** A free loopback port that is neither the owner's real server (7789) nor the usual test server (7799). */
export async function replayPort(probe: () => Promise<number> = probePort): Promise<number> {
  for (let i = 0; i < 50; i++) {
    const port = await probe();
    if (port !== REAL_SERVER_PORT && port !== DEFAULT_TEST_PORT) return port;
  }
  throw new Error("could not find a free port other than 7789 and 7799");
}

/** What the planted shim prints on stderr (kept in the job's check output; the refusal's own reason is the server's "The unit check failed" line). */
export const PLANTED_REFUSAL_REASON = "planted test refusal: bun test refused by the replay's test-only shim";

/** Writes a `bun` shim into `binDir`: refuses `bun test` where src/ holds a non-test file (the green check), else runs the real bun. */
export function writePlantedBunShim(binDir: string, realBun: string = process.execPath): string {
  mkdirSync(binDir, { recursive: true });
  const file = join(binDir, "bun");
  writeFileSync(
    file,
    `#!/bin/sh
if [ "$1" = "test" ] && [ -d src ] && ls src | grep -v '\\.test\\.' | grep -q .; then
  echo "${PLANTED_REFUSAL_REASON}" >&2
  exit 1
fi
exec "${realBun}" "$@"
`,
  );
  chmodSync(file, 0o755);
  return file;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

/** Job records (and the feature record) the runner wrote into its run folder, as [id, record]. */
function readRecords(dir: string): { records: Array<[string, unknown]>; feature: any } {
  const records: Array<[string, unknown]> = [];
  const jobsDir = join(dir, "jobs");
  if (existsSync(jobsDir)) {
    for (const f of readdirSync(jobsDir).filter((n) => n.endsWith(".json")).sort()) {
      try {
        records.push([f.replace(/\.json$/, ""), JSON.parse(readFileSync(join(jobsDir, f), "utf8"))]);
      } catch {
        // unreadable: skipped
      }
    }
  }
  let feature: any;
  try {
    feature = JSON.parse(readFileSync(join(dir, "feature.json"), "utf8"));
  } catch {
    feature = undefined;
  }
  if (feature) records.push([`feature ${feature.id ?? ""}`.trim(), feature]);
  return { records, feature };
}

async function main(): Promise<number> {
  const name = arg("--feature");
  if (!name) {
    console.log("FAIL ?: usage: e2e-replay.ts --feature <name> [--known-good <dir>] [--out-dir <folder>] [--max-ms <n>]");
    return 1;
  }
  const knownGood = resolve(arg("--known-good") ?? join(REPO_ROOT, ".harness", "e2e", "known-good", name));
  const outDir = resolve(arg("--out-dir") ?? join(REPO_ROOT, ".harness", "evidence", "e2e", `replay-${newRunId()}`));
  const maxMs = arg("--max-ms") ? Number(arg("--max-ms")) : DEFAULT_MAX_MS;
  try {
    loadKnownGood(knownGood);
    featureFromFile(FEATURES_FILE, name);
  } catch (error) {
    console.log(`FAIL ${name}: known-good folder ${knownGood} cannot be used: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const feature = featureFromFile(FEATURES_FILE, name);
  mkdirSync(outDir, { recursive: true });
  const base = mkdtempSync(join(tmpdir(), "e2e-replay-"));
  const realHome = join(base, "real-phone-models");
  const testHome = join(base, "test-home");
  mkdirSync(realHome, { recursive: true });
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: STUB_JOB_MODEL, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [STUB_JOB_MODEL], suggested: STUB_JOB_MODEL }));
  let firstFailure: (f: ReplayFailure) => void = () => {};
  const failed = new Promise<ReplayFailure>((res) => (firstFailure = res));
  const model = startScriptedModel(knownGood, {
    requestLog: join(outDir, "model-requests.jsonl"),
    messagesLog: join(outDir, "model-messages.jsonl"),
    onFailure: (f) => firstFailure(f),
  });
  const plant = process.argv.includes("--plant-refusal") || process.env.E2E_REPLAY_PLANT_REFUSAL === "1";
  const originalPath = process.env.PATH;
  if (plant) {
    writePlantedBunShim(join(base, "plant-bin"));
    process.env.PATH = `${join(base, "plant-bin")}:${originalPath ?? ""}`;
  }
  const port = await replayPort();
  const opts: TestServerOptions = { home: testHome, port, realHome, ollamaUrl: model.url };
  const startedAt = Date.now();
  let started = false;
  let result: ReplayResult;
  try {
    await start(opts);
    started = true;
    const token = readFileSync(testServerPaths(testHome).token, "utf8").trim();
    const baseUrl = `http://127.0.0.1:${port}`;
    const raced = await untilFirstFailure(runFeature({ baseUrl, token, feature, pollMs: 50, maxMs, outDir }), failed);
    const run = "run" in raced ? raced.run : { pass: false, reason: `stopped at the first scripted-model failure: ${raced.failure.detail}`, featureId: undefined };
    const { records, feature: featureRecord } = "run" in raced ? readRecords(outDir) : await serverRecords(baseUrl, token);
    const refusals = refusalsFrom(records, model.requests());
    const modelFailures = model.failures();
    const runner = { pass: run.pass, reason: run.reason, featureId: run.featureId };
    const verdict = replayVerdict({ runner, featureState: featureRecord?.state, refusals, modelFailures });
    result = { feature: name, ...verdict, durationMs: Date.now() - startedAt, port, refusals, modelFailures, remaining: model.remaining(), runner };
  } catch (error) {
    const reason = `the replay stopped: ${error instanceof Error ? error.message : String(error)}`;
    result = { feature: name, pass: false, reason, durationMs: Date.now() - startedAt, port, refusals: [], modelFailures: model.failures(), remaining: model.remaining(), runner: { pass: false, reason } };
  } finally {
    if (started) {
      try {
        await stop(opts);
      } catch {
        // nothing to stop
      }
    }
    model.stop();
    if (plant) process.env.PATH = originalPath;
    rmSync(base, { recursive: true, force: true });
  }
  writeReplayResult(outDir, result);
  console.log(`${result.pass ? "PASS" : "FAIL"} ${name}: ${result.reason}`);
  return result.pass ? 0 : 1;
}

if (import.meta.main) {
  try {
    process.exit(await main());
  } catch (error) {
    console.log(`FAIL replay: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
