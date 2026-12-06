import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition } from "./e2e-runner";

/**
 * FR223 (2): the run report lists the red-test disputes of the run's jobs, one line per red_test_dispute_decided event, under
 * "## Red-test disputes" before "## Jobs"; a run with none keeps today's report. A stand-in server (as in the warnings test) gives a
 * feature that is done with its approved jobs, and each job's record carries the events under test.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-disputes-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;
const HEADING = "## Red-test disputes";

type Event = { at: string; kind: string; detail: string };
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

const at = "2026-11-13T10:00:00.000Z";
const dispute = (detail: string): Event => ({ at, kind: "red_test_dispute_decided", detail });
const OUTSIDE_WRONG = "task 2: the dispute of the locked test src/a.test.ts was decided by dispute-reads-outside (wrong: the test is unlocked and a new red test is written for the same scenario): the test reads /tmp/x outside the project";
const LOUD_UNDECIDED = "task 1: the dispute of the locked test src/loud.test.ts was decided by none (undecided: the test stays locked)";
const LOUD_RIGHT = "task 1: the dispute of the locked test src/loud.test.ts was decided by review model (right: the test stays locked): the test matches the scenario";
const B_UNREADABLE = "task 3: the dispute of the locked test src/b.test.ts was decided by review model (unreadable verdict: the test stays locked)";

describe("e2e runner red-test disputes (FR223 (2))", () => {
  it("FR223 (2): with dispute events across two jobs, the report lists exactly those lines, in job then event order, before ## Jobs", async () => {
    const lines = await reportWith("disputed", [
      { id: "job-a", events: [{ at, kind: "red_started", detail: "the red stage began" }, dispute(OUTSIDE_WRONG), dispute(LOUD_UNDECIDED)] },
      { id: "job-b", events: [dispute(LOUD_RIGHT), { at, kind: "checks_passed", detail: "the checks passed" }, dispute(B_UNREADABLE)] },
    ]);
    const start = lines.indexOf(HEADING);
    expect(start).toBeGreaterThan(-1);
    expect(lines.slice(start, start + 7)).toEqual([
      HEADING,
      "",
      "- job-a: task 2, test src/a.test.ts, decided by dispute-reads-outside, outcome wrong",
      "- job-a: task 1, test src/loud.test.ts, decided by none, outcome undecided",
      "- job-b: task 1, test src/loud.test.ts, decided by review model, outcome right",
      "- job-b: task 3, test src/b.test.ts, decided by review model, outcome unreadable verdict",
      "",
    ]);
    expect(lines[start + 7]).toBe("## Jobs");
    expect(lines.filter((l) => l === HEADING).length).toBe(1);
  }, 60000);

  it("FR223 (2): with no dispute events, the report has no red-test disputes heading", async () => {
    const lines = await reportWith("quiet", [{ id: "job-q", events: [{ at, kind: "red_started", detail: "the red stage began" }] }]);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);

  it("FR223 (2): a job record with no events array has no red-test disputes heading", async () => {
    const lines = await reportWith("no-events", [{ id: "job-n" }]);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);

  it("FR223 (2): a dispute detail not in the server's shape is listed raw, never dropped", async () => {
    const odd = "the dispute of src/odd.test.ts went somewhere unexpected";
    const lines = await reportWith("odd", [{ id: "job-o", events: [dispute(odd)] }]);
    const start = lines.indexOf(HEADING);
    expect(start).toBeGreaterThan(-1);
    expect(lines.slice(start, start + 4)).toEqual([HEADING, "", `- job-o: ${odd}`, ""]);
  }, 60000);
});
