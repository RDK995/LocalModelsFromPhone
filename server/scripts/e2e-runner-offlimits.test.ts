import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { offLimitsLines, runFeature, type FeatureDefinition } from "./e2e-runner";

/**
 * FR243 (5): every off-limits block, repair and decision (and the file change an allowed decision makes) is a job event; the run
 * report lists them, one line per event, under "## Off-limits blocks and decisions" after "## Red-test disputes" and before "## Jobs";
 * a run with none keeps today's report. A stand-in server (as in the disputes test) gives a feature that is done with its jobs.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-offlimits-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;
const HEADING = "## Off-limits blocks and decisions";
const DISPUTES_HEADING = "## Red-test disputes";

type Event = { at: string; kind: string; detail?: string };
/** The jobs the stand-in serves, in order; an events value of undefined means that job's record has no events array at all. */
let standJobs: Array<{ id: string; events?: Event[] }> = [];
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
        // Done at once, with every stand-in job planned, checked and approved, so the run reaches finish() and fetches each job record.
        const ids = standJobs.map((j) => j.id);
        return Response.json({
          id: "stand-in",
          state: "done",
          plan: { jobs: ids.map(() => ({})), check_jobs: ids.map((_, i) => i + 1) },
          jobs: ids.map((id) => ({ id, outcome: "approved" })),
        });
      }
      const job = req.method === "GET" ? standJobs.find((j) => path === `/v1/jobs/${j.id}`) : undefined;
      if (job) {
        const record: Record<string, unknown> = { id: job.id, state: "approved" };
        if (job.events !== undefined) record.events = job.events;
        return Response.json(record);
      }
      return Response.json({ error: { message: "not expected" } }, { status: 404 });
    },
  });
}, 60000);

afterAll(() => {
  stand?.stop(true);
  rmSync(base, { recursive: true, force: true });
});

/** A run of the stand-in with the given jobs; returns its report lines. */
async function reportWith(name: string, jobs: Array<{ id: string; events?: Event[] }>): Promise<string[]> {
  standJobs = jobs;
  const dir = join(base, `run-${name}`);
  const result = await runFeature({ baseUrl: `http://127.0.0.1:${stand.port}`, token: "t", feature: { ...fixture, name }, pollMs: 20, outDir: dir });
  expect(result.pass).toBe(true);
  return readFileSync(join(dir, "report.md"), "utf8").split("\n");
}

const at = "2026-11-16T10:00:00.000Z";
const started: Event = { at, kind: "red_started", detail: "the red stage began" };
const passed: Event = { at, kind: "checks_passed", detail: "the checks passed" };
const BLOCK = "task 1: the green check is blocked: every failure is in tsconfig.json, which the task may not change";
const REPAIR = "task 1: repair add-dom-lib on tsconfig.json (green check): cleared the block";
const ALLOW = "task 1: decided by the review model on tsconfig.json (green check): allow: the DOM library is needed by the new test";
const KEEP = "task 2: decided by the review model on src/x.ts (green check): keep (unreadable answer): the reply is not a readable verdict";
const CHANGED = "task 1: changed tsconfig.json, allowed by the review model's decision";
const DISPUTE = "task 3: the dispute of the locked test src/b.test.ts was decided by review model (right: the test stays locked): the test matches the scenario";

describe("offLimitsLines (FR243 (5))", () => {
  it("FR243 (5): block, repair, decision (allow and keep) and file-changed events across two jobs list exactly those lines, in job then event order", () => {
    const lines = offLimitsLines([
      ["job-a", { id: "job-a", events: [started, { at, kind: "off_limits_block", detail: BLOCK }, { at, kind: "off_limits_repair", detail: REPAIR }, { at, kind: "off_limits_decision", detail: ALLOW }] }],
      ["job-b", { id: "job-b", events: [{ at, kind: "off_limits_decision", detail: KEEP }, passed, { at, kind: "off_limits_file_changed", detail: CHANGED }, { at, kind: "red_test_dispute_decided", detail: DISPUTE }] }],
    ]);
    expect(lines).toEqual([
      `- job-a: off_limits_block: ${BLOCK}`,
      `- job-a: off_limits_repair: ${REPAIR}`,
      `- job-a: off_limits_decision: ${ALLOW}`,
      `- job-b: off_limits_decision: ${KEEP}`,
      `- job-b: off_limits_file_changed: ${CHANGED}`,
    ]);
  });

  it("FR243 (5): a decision line carries the decider, the file, the outcome and the reason", () => {
    const [line] = offLimitsLines([["job-a", { events: [{ at, kind: "off_limits_decision", detail: ALLOW }] }]]);
    expect(line).toContain("decided by the review model");
    expect(line).toContain("on tsconfig.json");
    expect(line).toContain("allow: the DOM library is needed by the new test");
  });

  it("FR243 (5): a record with no events array, and an event with no string detail, do not throw", () => {
    expect(offLimitsLines([["job-n", { id: "job-n" }], ["job-u", undefined], ["job-null", null]])).toEqual([]);
    expect(offLimitsLines([["job-d", { events: [{ at, kind: "off_limits_block" }] }]])).toEqual(["- job-d: off_limits_block: "]);
  });

  it("FR243 (5): with no such events, no lines", () => {
    expect(offLimitsLines([["job-q", { events: [started, passed, { at, kind: "red_test_dispute_decided", detail: DISPUTE }] }]])).toEqual([]);
  });
});

describe("e2e runner off-limits report section (FR243 (5))", () => {
  it("FR243 (5): with such events across two jobs, the report lists exactly those lines after ## Red-test disputes and before ## Jobs", async () => {
    const lines = await reportWith("offlimits", [
      { id: "job-a", events: [started, { at, kind: "off_limits_block", detail: BLOCK }, { at, kind: "off_limits_repair", detail: REPAIR }, { at, kind: "off_limits_decision", detail: ALLOW }] },
      { id: "job-b", events: [{ at, kind: "off_limits_decision", detail: KEEP }, passed, { at, kind: "off_limits_file_changed", detail: CHANGED }] },
    ]);
    const start = lines.indexOf(HEADING);
    expect(start).toBeGreaterThan(-1);
    expect(lines.slice(start, start + 9)).toEqual([
      HEADING,
      "",
      `- job-a: off_limits_block: ${BLOCK}`,
      `- job-a: off_limits_repair: ${REPAIR}`,
      `- job-a: off_limits_decision: ${ALLOW}`,
      `- job-b: off_limits_decision: ${KEEP}`,
      `- job-b: off_limits_file_changed: ${CHANGED}`,
      "",
      "## Jobs",
    ]);
    expect(lines.filter((l) => l === HEADING).length).toBe(1);
  }, 60000);

  it("FR243 (5): with both disputes and off-limits events, the disputes section comes first, then this one, then ## Jobs", async () => {
    const lines = await reportWith("both", [
      { id: "job-c", events: [{ at, kind: "red_test_dispute_decided", detail: DISPUTE }, { at, kind: "off_limits_decision", detail: ALLOW }] },
    ]);
    const disputes = lines.indexOf(DISPUTES_HEADING);
    const offLimits = lines.indexOf(HEADING);
    const jobs = lines.indexOf("## Jobs");
    expect(disputes).toBeGreaterThan(-1);
    expect(offLimits).toBeGreaterThan(disputes);
    expect(jobs).toBeGreaterThan(offLimits);
    expect(lines.slice(offLimits, jobs)).toEqual([HEADING, "", `- job-c: off_limits_decision: ${ALLOW}`, ""]);
  }, 60000);

  it("FR243 (5): with no such events, the report has no off-limits heading", async () => {
    const lines = await reportWith("quiet", [{ id: "job-q", events: [started, passed] }]);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);

  it("FR243 (5): a job record with no events array has no off-limits heading", async () => {
    const lines = await reportWith("no-events", [{ id: "job-n" }]);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);
});
