import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { JobView, JobsListResponse } from "@shared/api";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import type { Job } from "../jobs/jobStore";

// Compile-time guard: the shared wire type must stay a structural subset of the server's Job.
export const asView = (job: Job): JobView => job;

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "jobs-qm-"));
dirs.push(base);
setValidToken("t");
const ollama = {} as unknown as OllamaStateClient;
const make = (name: string, queueMode?: "start_at_once" | "run_on_my_word") =>
  createServer({
    ollama,
    port: 0,
    projects: { configFile: join(base, "projects.json") },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), queueMode },
  });
const servers = [make("default"), make("onword", "run_on_my_word"), make("once", "start_at_once")];
afterAll(() => servers.forEach((s) => s.stop(true)));
const list = async (s: (typeof servers)[number]) =>
  (await (await fetch(`http://127.0.0.1:${s.port}/v1/jobs`, { headers: { Authorization: "Bearer t" } })).json()) as JobsListResponse;

describe("GET /v1/jobs queue mode", () => {
  it("returns the default mode alongside the jobs", async () => {
    expect(await list(servers[0])).toEqual({ jobs: [], queue_mode: "start_at_once" });
  });
  it("returns run_on_my_word when so configured", async () => {
    expect((await list(servers[1])).queue_mode).toBe("run_on_my_word");
  });
  it("returns start_at_once when so configured", async () => {
    expect((await list(servers[2])).queue_mode).toBe("start_at_once");
  });
});
