import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zzw-T2 / FR168 (2) and (3) / AC167 (d)(e): when POST /v1/projects answers 409 name_taken, the run's reason says the project was
 * left over from an earlier run and the test server was not cleared; any other refusal keeps today's wording.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-leftover-"));
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;
const LEFTOVER = "a project with this name was left over from an earlier run; the test server was not cleared";

/** A stand-in server that answers POST /v1/projects with the given status and body, and nothing else is expected. */
function stubFor(status: number, body: unknown): { url: string; stop: () => void } {
  const stub = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (req) => {
      const path = new URL(req.url).pathname;
      if (req.method === "POST" && path === "/v1/projects") return Response.json(body, { status });
      return Response.json({ error: "not_expected", message: "not expected" }, { status: 404 });
    },
  });
  return { url: `http://127.0.0.1:${stub.port}`, stop: () => stub.stop(true) };
}

async function runAgainst(name: string, status: number, body: unknown): Promise<{ result: RunResult; dir: string }> {
  const stub = stubFor(status, body);
  const dir = join(base, `run-${name}`);
  try {
    const result = await runFeature({ baseUrl: stub.url, token: "t", feature: { ...fixture, name: `${fixture.name}-${name}` }, pollMs: 20, outDir: dir });
    return { result, dir };
  } finally {
    stub.stop();
  }
}

describe("e2e runner: a leftover project name (FR168)", () => {
  it("M63zzw-AC3: 409 name_taken on POST /v1/projects ends the run as FAIL with the leftover sentence in the reason, report and summary", async () => {
    const { result, dir } = await runAgainst("taken", 409, { error: "name_taken", message: 'A project named "x" already exists.' });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("POST /v1/projects was refused with 409");
    expect(result.reason).toContain(LEFTOVER);
    const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
    expect(report.find((l) => l.startsWith("- The server's reason:"))).toContain(LEFTOVER);
    expect(report.find((l) => l.startsWith("- Summary:"))).toContain(LEFTOVER);
  }, 60000);

  it("M63zzw-AC3: a 401 on POST /v1/projects keeps today's wording and does not mention a leftover project", async () => {
    const { result, dir } = await runAgainst("refused", 401, { error: "unauthorized", message: "The token is not valid." });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("POST /v1/projects was refused with 401");
    expect(result.reason).not.toContain("left over");
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).not.toContain("left over");
  }, 60000);
});
