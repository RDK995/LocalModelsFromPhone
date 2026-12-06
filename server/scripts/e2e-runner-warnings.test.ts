import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition } from "./e2e-runner";

/**
 * FR197 (3) / AC196 (d): the run report lists the out-of-task warnings of the run's jobs, one line per red_out_of_task_warning event,
 * only when there is at least one; a run with none keeps today's report. A stand-in server (as in the plan guard test) gives a feature
 * that is done with one approved job, and that job's record carries the events under test.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-warnings-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;
const JOB_ID = "job-warn";
const HEADING = "## Out-of-task warnings";

/** The events the stand-in's job record carries; undefined means the record has no events array at all. */
let jobEvents: Array<{ at: string; kind: string; detail: string }> | undefined;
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
        // Done at once, with one planned job that is approved, so the run reaches finish() and fetches the job record.
        return Response.json({ id: "stand-in", state: "done", plan: { jobs: [{}], check_jobs: [1] }, jobs: [{ id: JOB_ID, outcome: "approved" }] });
      }
      if (req.method === "GET" && path === `/v1/jobs/${JOB_ID}`) {
        const record: Record<string, unknown> = { id: JOB_ID, state: "approved" };
        if (jobEvents !== undefined) record.events = jobEvents;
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

/** A run of the stand-in with the given job events; returns its report lines. */
async function reportWith(name: string, events: Array<{ at: string; kind: string; detail: string }> | undefined): Promise<string[]> {
  jobEvents = events;
  const dir = join(base, `run-${name}`);
  const result = await runFeature({ baseUrl: `http://127.0.0.1:${stand.port}`, token: "t", feature: { ...fixture, name }, pollMs: 20, outDir: dir });
  expect(result.pass).toBe(true);
  return readFileSync(join(dir, "report.md"), "utf8").split("\n");
}

const at = "2026-11-10T10:00:00.000Z";
const WARNING_1 = "task 1: src/loud.test.ts reads ../outside.txt, which no task owns; let through";
const WARNING_2 = "task 2: src/loud.test.ts reads notes/later.md, which no task owns; let through";

describe("e2e runner out-of-task warnings (FR197 (3), AC196 (d))", () => {
  it("AC196 (d): with two red_out_of_task_warning events, the report lists exactly those two lines, in order, before ## Jobs", async () => {
    const lines = await reportWith("warned", [
      { at, kind: "red_started", detail: "the red stage began" },
      { at, kind: "red_out_of_task_warning", detail: WARNING_1 },
      { at, kind: "checks_passed", detail: "the checks passed" },
      { at, kind: "red_out_of_task_warning", detail: WARNING_2 },
    ]);
    const start = lines.indexOf(HEADING);
    expect(start).toBeGreaterThan(-1);
    expect(lines.slice(start, start + 5)).toEqual([HEADING, "", `- ${JOB_ID}: ${WARNING_1}`, `- ${JOB_ID}: ${WARNING_2}`, ""]);
    expect(lines[start + 5]).toBe("## Jobs");
    expect(lines.filter((l) => l === "## Jobs").length).toBe(1);
  }, 60000);

  it("AC196 (d): with no red_out_of_task_warning events, the report has no out-of-task heading", async () => {
    const lines = await reportWith("quiet", [{ at, kind: "red_started", detail: "the red stage began" }]);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);

  it("AC196 (d): a job record with no events array has no out-of-task heading", async () => {
    const lines = await reportWith("no-events", undefined);
    expect(lines).not.toContain(HEADING);
    expect(lines).toContain("## Jobs");
  }, 60000);
});
