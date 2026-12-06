/**
 * M63zzzzzze-T4 (FR244 (2), AC243): a planted wrong refusal, made only by a test-only `bun` shim on the replay's own test server
 * PATH (--plant-refusal), makes the replay of the unchanged known-good replies fail and list the gate, the step and the server's reason.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const SERVER_DIR = resolve(import.meta.dir, "..");
const out = mkdtempSync(join(tmpdir(), "e2e-replay-planted-test-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("replay with a planted refusal", () => {
  test("fails and lists the planted refusal with gate, step and the server's reason", async () => {
    const proc = Bun.spawn(["bun", "scripts/e2e-replay.ts", "--feature", "e2e-word-count", "--plant-refusal", "--out-dir", out, "--max-ms", "120000"], {
      cwd: SERVER_DIR,
      stdout: "pipe",
      stderr: "pipe",
    });
    const code = await proc.exited;
    expect(code).not.toBe(0);
    const result = JSON.parse(readFileSync(join(out, "replay.json"), "utf8"));
    expect(result.pass).toBe(false);
    const planted = result.refusals.filter((r: any) => r.gate === "check_failed" && r.step === "worker turns" && r.reason.includes("The unit check failed (bun test src/wordCount.test.ts, exit 1)"));
    expect(planted.length).toBeGreaterThanOrEqual(1);
    const md = readFileSync(join(out, "replay.md"), "utf8");
    expect(md).toContain("gate check_failed | step worker turns | reason task 1: The unit check failed");
  }, 120000);
});
