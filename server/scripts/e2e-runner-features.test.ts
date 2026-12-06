import { describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { featureFromFile } from "./e2e-runner";

/** M63zl-T1 / FR138: the owner-editable test features file, and the runner taking a feature from it by name. */

const FEATURES_FILE = join(import.meta.dir, "..", "..", ".harness", "e2e", "test-features.json");
const NAMES = ["e2e-front-end-screen", "e2e-word-count", "e2e-list-screen"];

/** A free loopback port with nothing listening on it. */
async function freePort(): Promise<number> {
  return await new Promise((resolve) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
  });
}

async function runCli(name: string): Promise<{ code: number; out: string }> {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), "e2e-runner-features-"));
  const child = spawn(process.execPath, ["scripts/e2e-runner.ts", "--base-url", `http://127.0.0.1:${port}`, "--token", "not-a-real-token", "--features", FEATURES_FILE, "--name", name, "--out-dir", dir], {
    cwd: join(import.meta.dir, ".."),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? -1)));
  return { code, out };
}

describe("M63zl-T1 test features file", () => {
  it("M63zl-AC1: the repo's test features file holds the three features with their language, request and answer", () => {
    const file = JSON.parse(readFileSync(FEATURES_FILE, "utf8"));
    expect(file.features.map((f: any) => f.name)).toEqual(NAMES);
    for (const f of file.features) {
      expect(f.language).toBe("typescript");
      expect(f.name.length).toBeGreaterThan(0);
      expect(f.name.length).toBeLessThanOrEqual(64);
      expect(f.name).toMatch(/^[A-Za-z0-9-]+$/);
      expect(typeof f.answer).toBe("string");
    }
    const [a, b, c] = file.features;
    expect(a.request).toBe("Front end screen with a header a text input field and a submit button");
    expect(b.request).toMatch(/word/i);
    expect(b.request).toMatch(/count/i);
    expect(b.request).toMatch(/no screen/i);
    expect(c.request).toMatch(/add/i);
    expect(c.request).toMatch(/remov/i);
    expect(c.request).toMatch(/item/i);
  });

  it("M63zl-AC1: featureFromFile returns each feature by name; an unknown name throws naming it and listing the three", () => {
    for (const name of NAMES) expect(featureFromFile(FEATURES_FILE, name).name).toBe(name);
    expect(featureFromFile(FEATURES_FILE, "e2e-word-count").language).toBe("typescript");
    let message = "";
    try {
      featureFromFile(FEATURES_FILE, "nope");
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("nope");
    for (const name of NAMES) expect(message).toContain(name);
  });

  it("M63zl-AC1: the runner CLI takes the feature from the file by name (--features, --name)", async () => {
    const { code, out } = await runCli("e2e-word-count");
    expect(code).toBe(1);
    expect(out.trim().split("\n")).toHaveLength(1);
    expect(out.startsWith("FAIL e2e-word-count")).toBe(true);
  }, 60000);

  it("M63zl-AC1: the runner CLI fails naming an unknown feature name", async () => {
    const { code, out } = await runCli("nope");
    expect(code).toBe(1);
    expect(out).toMatch(/^FAIL .*nope/);
  }, 60000);
});
