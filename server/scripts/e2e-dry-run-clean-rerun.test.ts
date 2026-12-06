import { afterAll, describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanRerunVerdict } from "./e2e-dry-run";

/** M63zp-T3 / FR137 amended, AC137: a run, a move-aside of its leftovers, and a second run of the same feature with no 409. */

const out = mkdtempSync(join(tmpdir(), "e2e-clean-rerun-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("clean re-run verdict", () => {
  it("M63zp-AC4: two passes, no 409 and the folder kept is as planned; anything else gets a plain message", () => {
    expect(cleanRerunVerdict(["pass", "pass"], ["ok", "ok"], true)).toBeNull();
    const prefix = "The clean re-run dry run did not go as planned: ";
    const cases: Array<[Array<"pass" | "fail">, string[], boolean]> = [
      [["pass", "fail"], ["a", "b"], true],
      [["fail", "pass"], ["a", "b"], true],
      [["fail", "fail"], ["a", "b"], true],
      [["pass"], ["a"], true],
      [[], [], true],
      [["pass", "pass", "pass"], ["a", "b", "c"], true],
      [["pass", "pass"], ["a", "was refused with 409: exists"], true],
      [["pass", "pass"], ["ok", "ok"], false],
    ];
    for (const [o, r, kept] of cases) expect(cleanRerunVerdict(o, r, kept)).toStartWith(prefix);
  });

  it("M63zp-AC4: importing the script does not start a dry run", async () => {
    const script = join(import.meta.dir, "e2e-dry-run.ts");
    const child = spawn(process.execPath, ["-e", `await import(${JSON.stringify(script)}); console.log("IMPORTED_OK")`], { cwd: join(import.meta.dir, ".."), stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let output = "";
    child.stdout.on("data", (d) => ((stdout += d), (output += d)));
    child.stderr.on("data", (d) => (output += d));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, 15000);
    const code: number | null = await new Promise((resolve) => child.on("close", (c) => resolve(c)));
    clearTimeout(timer);
    if (code !== 0) console.error(output);
    expect(timedOut).toBe(false);
    expect(code).toBe(0);
    expect(stdout).toContain("IMPORTED_OK");
    expect(output).not.toMatch(/went as planned|did not go as planned|stopped: |moved: |Run 1/);
    expect(existsSync(join(out, "round-log.md"))).toBe(false);
  }, 30000);
});

describe("e2e dry run --clean-rerun", () => {
  it("M63zp-AC4: two passes of the same feature, the second creates its project without a 409, moved-aside folder kept", async () => {
    const child = spawn(process.execPath, ["scripts/e2e-dry-run.ts", "--clean-rerun", "--out-dir", out], { cwd: join(import.meta.dir, ".."), stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? -1)));
    if (code !== 0) console.error(output);
    expect(code).toBe(0);

    const folders = readdirSync(out, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    expect(folders.length).toBe(2);

    const log = readFileSync(join(out, "round-log.md"), "utf8");
    const entries = log.split(/^## Run \d+\n/m).slice(1);
    expect(entries.length).toBe(2);
    const field = (entry: string, label: string) => entry.split("\n").find((l) => l.startsWith(`- ${label}: `))?.slice(`- ${label}: `.length);
    expect(field(entries[0], "Feature")).toBe("e2e-front-end-screen");
    expect(field(entries[1], "Feature")).toBe(field(entries[0], "Feature"));
    expect(field(entries[0], "Result")).toBe("pass");
    expect(field(entries[1], "Result")).toBe("pass");
    expect(field(entries[0], "Round")).toBe("0");
    expect(field(entries[1], "Round")).toBe("1");

    for (const f of folders) expect(existsSync(join(out, f, "real-server.jsonl"))).toBe(false);
    const second = join(out, folders[1]);
    const requests = readFileSync(join(second, "requests.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const create = requests.find((r) => r.method === "POST" && r.path === "/v1/projects");
    expect(create).toBeDefined();
    expect(create.status).toBeLessThan(300);
    expect(requests.some((r) => r.status === 409)).toBe(false);
    expect(readFileSync(join(second, "report.md"), "utf8")).not.toContain("409");

    const moved = readFileSync(join(out, "moved-aside.md"), "utf8");
    expect(moved).toContain("moved: ");
    expect(moved).toContain("projects.json-entry.json");
    expect(moved).toContain(`projects/${field(entries[0], "Feature")}`);
  }, 600000);
});
