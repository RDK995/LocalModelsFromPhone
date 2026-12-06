/**
 * M51-T17 repro helpers. READ-ONLY with respect to the fixtures and the server: each fixture is
 * copied (rsync, no .git) into a fresh temp directory and every gate runs on that copy only.
 * No model, no HTTP API, no worktree is touched.
 */
import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";

export const ROOT = resolve(import.meta.dir, "../../../../..");
export const RECORDS = join(ROOT, ".harness/evidence/M51/run3/records");
export const FIXTURES = join(process.env.HOME ?? "", "Projects/ken-code");

// uv must not reach the network; Python must not write bytecode anywhere.
process.env.UV_OFFLINE = "1";
process.env.PYTHONDONTWRITEBYTECODE = "1";

export interface RecordJob {
  id: string;
  approved_scenarios: { feature: string; plain_text: { steps: Array<{ keyword: string; text: string; new: boolean }> } };
  events: Array<{ at: string; kind: string; detail?: string }>;
  stuck: { output: string };
  [k: string]: unknown;
}

export function loadRecord(name: string): RecordJob {
  return JSON.parse(readFileSync(join(RECORDS, `${name}.json`), "utf8")) as RecordJob;
}

/** A throwaway copy of a fixture project. Python: no .venv (uv rebuilds it offline from its cache). TS: node_modules copied. */
export function copyFixture(name: "m51-py" | "m51-ts"): string {
  const dir = mkdtempSync(join(tmpdir(), `t17-${name}-`));
  const excludes = ["--exclude", ".git", ...(name === "m51-py" ? ["--exclude", ".venv"] : [])];
  execFileSync("rsync", ["-a", ...excludes, `${join(FIXTURES, name)}/`, `${dir}/`]);
  return dir;
}

export function cleanup(dir: string): void {
  if (dir.startsWith(tmpdir())) rmSync(dir, { recursive: true, force: true });
}

let failed = 0;
export function check(cond: boolean, what: string, extra?: unknown): void {
  if (cond) console.log(`OK   ${what}`);
  else {
    failed++;
    console.log(`FAIL ${what}`);
    if (extra !== undefined) console.log(typeof extra === "string" ? extra : JSON.stringify(extra, null, 2));
  }
}

export function finish(): never {
  console.log(failed === 0 ? "ALL CHECKS REPRODUCED" : `${failed} CHECK(S) DID NOT REPRODUCE`);
  process.exit(failed === 0 ? 0 : 1);
}

export function eventDetail(job: RecordJob, kind: string, attempt: number): string | undefined {
  return job.events.find((e) => e.kind === kind && (e.detail ?? "").startsWith(`attempt ${attempt}:`))?.detail;
}
