import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition } from "./e2e-runner";

/**
 * FR260 / AC259: finish() accepts a feature job that ended already_done when the server's record of that job agrees, needs at least one
 * approved job and a passing latest check run alongside it, and names the already-done jobs and the check run in the pass reason.
 * A stand-in server serves a done feature and the job records under test.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-already-done-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;

let outcomes: string[] = [];
let checkRuns: Array<{ after_job: number; passed: number; total: number }> = [];
let records: Record<string, Record<string, unknown>> = {};
let stand: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  const folder = join(base, "stand-in-project");
  mkdirSync(folder, { recursive: true });
  for (const args of [["init", "-q"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"]]) execFileSync("git", ["-C", folder, ...args]);
  stand = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (req) => {
      const path = new URL(req.url).pathname;
      if (req.method === "POST" && path === "/v1/projects") return Response.json({ project: { name: "p", folder } }, { status: 201 });
      if (req.method === "POST" && path === "/v1/features") return Response.json({ id: "stand-in" }, { status: 201 });
      if (req.method === "GET" && path === "/v1/features/stand-in") {
        return Response.json({
          id: "stand-in",
          state: "done",
          plan: { jobs: outcomes.map(() => ({})), check_jobs: [1] },
          jobs: outcomes.map((outcome, i) => ({ id: `j${i + 1}`, outcome })),
          check_runs: checkRuns.map((c) => ({ ...c, summary: `${c.passed} of ${c.total} feature checks pass` })),
        });
      }
      const m = path.match(/^\/v1\/jobs\/(j\d+)$/);
      if (req.method === "GET" && m && records[m[1]]) return Response.json(records[m[1]]);
      return Response.json({ error: { message: "not expected" } }, { status: 404 });
    },
  });
}, 60000);

afterAll(() => {
  stand?.stop(true);
  rmSync(base, { recursive: true, force: true });
});

const at = "2026-11-10T10:00:00.000Z";
const approvedRecord = (id: string) => ({ id, state: "approved", events: [], sign_off: { by: "owner" }, decisions: [{ kind: "approve" }] });
const doneEarlier = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  state: "approved",
  events: [{ at, kind: "already_done", detail: "the checks already passed" }],
  sign_off: null,
  decisions: [],
  ...extra,
});

async function run(name: string, o: string[], runs: Array<{ after_job: number; passed: number; total: number }>, recs: Record<string, Record<string, unknown>>) {
  outcomes = o;
  checkRuns = runs;
  records = recs;
  const dir = join(base, `run-${name}`);
  const result = await runFeature({ baseUrl: `http://127.0.0.1:${stand.port}`, token: "t", feature: { ...fixture, name }, pollMs: 20, outDir: dir });
  return { result, report: readFileSync(join(dir, "report.md"), "utf8") };
}

const three = ["approved", "already_done", "approved"];
const goodRecords = () => ({ j1: approvedRecord("j1"), j2: doneEarlier("j2"), j3: approvedRecord("j3") });

describe("e2e runner accepts an already-done job (FR260, AC259)", () => {
  it("(a) passes with an already-done job and a latest check run of 3 of 3, and names both in the reason and report", async () => {
    const { result, report } = await run("pass", three, [{ after_job: 1, passed: 1, total: 3 }, { after_job: 3, passed: 3, total: 3 }], goodRecords());
    expect(result.pass).toBe(true);
    expect(result.reason).toBe("the feature is done with 2 approved, 1 already done by earlier work (job j2), and the last check run passed 3 of 3");
    expect(report).toContain(`- Summary: ${result.reason}`);
  }, 60000);

  it("(b) fails when the latest check run did not pass everything", async () => {
    const { result } = await run("failing-check", three, [{ after_job: 3, passed: 2, total: 3 }], goodRecords());
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("passed 2 of 3");
  }, 60000);

  it("(c) fails when the already-done job's record has no already_done event", async () => {
    const { result } = await run("no-event", three, [{ after_job: 3, passed: 3, total: 3 }], { ...goodRecords(), j2: doneEarlier("j2", { events: [] }) });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("job j2");
    expect(result.reason).toContain("no already_done event");
  }, 60000);

  it("(d) fails when every entry is already_done", async () => {
    const { result } = await run("only-done", ["already_done", "already_done"], [{ after_job: 2, passed: 3, total: 3 }], { j1: doneEarlier("j1"), j2: doneEarlier("j2") });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("no job was approved");
  }, 60000);

  it("(e) fails when the already-done job has a sign-off", async () => {
    const { result } = await run("signed", three, [{ after_job: 3, passed: 3, total: 3 }], { ...goodRecords(), j2: doneEarlier("j2", { sign_off: { by: "owner" } }) });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("job j2");
    expect(result.reason).toContain("sign-off");
  }, 60000);
});
