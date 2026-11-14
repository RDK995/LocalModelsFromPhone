import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runnerArgs } from "./e2e-driver";
import { runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zzzzzl-T3 / FR228 (3) and (4) / AC227: with the queue check on the runner looks at GET /v1/jobs before it makes the project and fails
 * at once when a job holds the queue; a stall while the current job is queued carries the job's waiting_to_start_because.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-queue-check-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;

interface Stub {
  url: string;
  seen: string[];
  stop: () => void;
}

/** A stand-in server: GET /v1/jobs lists `jobs`; POST /v1/projects is refused (the run ends there); other paths come from `extra`. */
function stubFor(jobs: unknown[], extra: (method: string, path: string) => Response | undefined = () => undefined): Stub {
  const seen: string[] = [];
  const stub = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (req) => {
      const path = new URL(req.url).pathname;
      seen.push(`${req.method} ${path}`);
      const other = extra(req.method, path);
      if (other) return other;
      if (req.method === "GET" && path === "/v1/jobs") return Response.json({ jobs, queue_mode: "manual" });
      if (req.method === "POST" && path === "/v1/projects") return Response.json({ error: "name_taken", message: "taken" }, { status: 409 });
      return Response.json({ error: "not_expected", message: "not expected" }, { status: 404 });
    },
  });
  return { url: `http://127.0.0.1:${stub.port}`, seen, stop: () => stub.stop(true) };
}

async function runAgainst(name: string, stub: Stub, extra: Partial<Parameters<typeof runFeature>[0]> = {}): Promise<{ result: RunResult; dir: string }> {
  const dir = join(base, `run-${name}`);
  try {
    const result = await runFeature({ baseUrl: stub.url, token: "t", feature: { ...fixture, name: `${fixture.name}-${name}` }, pollMs: 20, outDir: dir, ...extra });
    return { result, dir };
  } finally {
    stub.stop();
  }
}

describe("e2e runner: the queue check (FR228)", () => {
  it("M63zzzzzl-AC3: check on and an interrupted job of another project fails the run before any POST /v1/projects, naming job, project and state", async () => {
    const stub = stubFor([{ id: "job-old", project: "other-proj", state: "interrupted", waiting_for: null }]);
    const { result } = await runAgainst("holder", stub, { queueCheck: true });
    expect(result.pass).toBe(false);
    expect(result.reason).toBe("the test server was not cleared: job job-old of project other-proj is interrupted and holds the queue");
    expect(stub.seen).toContain("GET /v1/jobs");
    expect(stub.seen).not.toContain("POST /v1/projects");
  }, 60000);

  it("M63zzzzzl-AC3: a job waiting for a package is named with what it waits for", async () => {
    const stub = stubFor([{ id: "job-p", project: "pp", state: "waiting_for_you", waiting_for: "package" }]);
    const { result } = await runAgainst("waiting", stub, { queueCheck: true });
    expect(result.reason).toBe("the test server was not cleared: job job-p of project pp is waiting_for_you (package) and holds the queue");
  }, 60000);

  it("M63zzzzzl-AC3: check on with an empty list, or only non-holding jobs, goes on to POST /v1/projects", async () => {
    for (const [name, jobs] of [
      ["empty", []],
      ["nonholding", [{ id: "a", project: "p", state: "done", waiting_for: null }, { id: "b", project: "p", state: "queued", waiting_for: null }, { id: "c", project: "p", state: "waiting_for_you", waiting_for: "approval" }]],
    ] as Array<[string, unknown[]]>) {
      const stub = stubFor(jobs);
      const { result } = await runAgainst(name, stub, { queueCheck: true });
      expect(result.reason).not.toContain("not cleared: job");
      expect(stub.seen).toContain("POST /v1/projects");
      expect(stub.seen.indexOf("GET /v1/jobs")).toBeLessThan(stub.seen.indexOf("POST /v1/projects"));
    }
  }, 60000);

  it("M63zzzzzl-AC3: with the check off no GET /v1/jobs is made", async () => {
    const stub = stubFor([{ id: "job-old", project: "other-proj", state: "interrupted", waiting_for: null }]);
    await runAgainst("off", stub);
    expect(stub.seen).toEqual(["POST /v1/projects"]);
  }, 60000);
});

describe("e2e runner: a stall while the job is queued (FR228)", () => {
  it("M63zzzzzl-AC3: the stall reason and report.md carry the job's waiting_to_start_because", async () => {
    const because = "job abc of project zzz is interrupted and holds the queue";
    const stub = stubFor([], (method, path) => {
      if (method === "POST" && path === "/v1/projects") return Response.json({ project: { name: "p", folder: base } }, { status: 201 });
      if (method === "POST" && path === "/v1/features") return Response.json({ id: "f1" }, { status: 201 });
      if (method === "GET" && path === "/v1/features/f1") return Response.json({ id: "f1", state: "running", jobs: [{ id: "j1" }] });
      if (method === "GET" && path === "/v1/jobs/j1") return Response.json({ id: "j1", state: "queued", waiting_for: null, waiting_to_start_because: because });
      return undefined;
    });
    const { result, dir } = await runAgainst("stall", stub, { stallMs: 300 });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("nothing in the feature's or current job's record changed for");
    expect(result.reason).toContain(`; the job was waiting to start because ${because}`);
    const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
    expect(report.find((l) => l.startsWith("- The server's reason:"))).toContain(because);
  }, 60000);
});

describe("e2e runner command line: --queue-check (FR228 (3))", () => {
  it("M63zzzzzl-AC3: the CLI with --queue-check fails before POST /v1/projects when an interrupted job of another project holds the queue", async () => {
    const stub = stubFor([{ id: "job-old", project: "other-proj", state: "interrupted", waiting_for: null }]);
    try {
      const feature = join(base, "cli-feature.json");
      await Bun.write(feature, JSON.stringify({ ...fixture, name: `${fixture.name}-cli` }));
      const proc = Bun.spawn(["bun", "run", join(import.meta.dir, "e2e-runner.ts"), "--base-url", stub.url, "--token", "t", "--feature", feature, "--queue-check", "--poll-ms", "20", "--out-dir", join(base, "run-cli")], { stdout: "pipe", stderr: "pipe" });
      const out = await new Response(proc.stdout).text();
      expect(await proc.exited).toBe(1);
      expect(out).toContain("the test server was not cleared: job job-old of project other-proj is interrupted and holds the queue");
      expect(stub.seen).toContain("GET /v1/jobs");
      expect(stub.seen).not.toContain("POST /v1/projects");
    } finally {
      stub.stop();
    }
  }, 60000);

  it("M63zzzzzl-AC3: the driver's fresh-run command line includes --queue-check and its resume command line does not", () => {
    const o = { evidenceDir: "/e", featuresPath: "/f.json", feature: "f", runId: "r1", testUrl: "http://127.0.0.1:1", tokenFile: "/t" };
    expect(runnerArgs(o)).toContain("--queue-check");
    expect(runnerArgs({ ...o, resumeFrom: "old" })).not.toContain("--queue-check");
    expect(runnerArgs({ ...o, resumeFrom: "old" })).toContain("--resume-from");
  });
});
