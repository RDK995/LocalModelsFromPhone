import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { JobService } from "./jobs";
import type { OllamaChatClient } from "../generations/manager";

/** FR263 (1),(7) / M63zzzzzzza-AC5: "getting_ready" is a job state; a plain job made the way POST /v1/jobs makes it does not start in it. */

const base = mkdtempSync(join(tmpdir(), "getting-ready-state-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const ollama = {} as unknown as OllamaChatClient;
const service = new JobService(join(base, "jobs"), ollama, () => null, join(base, "wt"), () => {}, "start_at_once", { featureWaitPollMs: 5 });

describe("getting_ready job state (FR263)", () => {
  it("a job outside a feature starts in a state other than getting_ready", () => {
    const job = service.create({ name: "plain-project", language: "typescript" }, "Add a hello page");
    expect(job.state).not.toBe("getting_ready");
  });
});
