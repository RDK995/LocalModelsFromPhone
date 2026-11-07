import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** M63zs-T5: the practice script runs the driver's own start/stop commands through four planted scenarios with fake steps. */

const SERVER_DIR = resolve(import.meta.dir, "..");
const OUT = mkdtempSync(join(tmpdir(), "e2e-driver-practice-test-"));

interface ScenarioResult {
  name: string;
  ok: boolean;
  startShell: { pid: number; exitedWhileDriverAlive: boolean };
  driverPid: number;
  caffeinateSeen: boolean;
  stepOrder: string[];
  judgementSteps: number;
  judgementPids: number;
  alerts: string[];
  outcomeKind: string;
  has7789: boolean;
  problems: string[];
}

let exit = -1;
let output = "";
let results: ScenarioResult[] = [];

afterAll(() => {
  rmSync(OUT, { recursive: true, force: true });
});

describe("driver practice script", () => {
  it("runs the four scenarios to their expected outcomes and files the evidence", async () => {
    const p = Bun.spawn([process.execPath, "run", "scripts/e2e-driver-practice.ts", "--out-dir", OUT], {
      cwd: SERVER_DIR,
      stdout: "pipe",
      stderr: "pipe",
    });
    output = (await new Response(p.stdout).text()) + (await new Response(p.stderr).text());
    exit = await p.exited;
    if (exit !== 0) console.log(output);
    if (existsSync(join(OUT, "results.json"))) results = JSON.parse(readFileSync(join(OUT, "results.json"), "utf8")).scenarios;
    expect(exit).toBe(0);
    expect(results.map((r) => r.name)).toEqual(["full", "no-fix", "failed-twice", "stop-command"]);
  }, 180_000);

  it("ends each scenario the planned way with the planned order of steps", () => {
    const by = Object.fromEntries(results.map((r) => [r.name, r]));
    expect(by["full"].outcomeKind).toBe("end-condition");
    expect(by["full"].stepOrder).toEqual([
      "run:pass", "run:fail", "diagnose", "plan-fix", "build", "review", "restart", "run:pass", "run:pass", "run:pass", "end",
    ]);
    expect(by["no-fix"].outcomeKind).toBe("no-fix");
    expect(by["no-fix"].stepOrder).toEqual(["run:fail", "diagnose", "end"]);
    expect(by["failed-twice"].outcomeKind).toBe("failed-twice");
    expect(by["failed-twice"].stepOrder).toEqual(["run:fail", "diagnose", "diagnose", "end"]);
    expect(by["stop-command"].outcomeKind).toBe("stop-requested");
    expect(by["stop-command"].stepOrder).toEqual(["run:fail", "diagnose", "end"]);
  });

  it("sends exactly one alert in each scenario, to the alerts file", () => {
    for (const r of results) expect(r.alerts.length).toBe(1);
    const by = Object.fromEntries(results.map((r) => [r.name, r]));
    expect(by["full"].alerts[0]).toContain("all three tests passed");
    expect(by["no-fix"].alerts[0]).toContain("could not find a fix");
    expect(by["failed-twice"].alerts[0]).toContain("failed to finish twice");
    expect(by["stop-command"].alerts[0]).toContain("stopped the loop as you asked");
  });

  it("started the driver in the background, kept the Mac awake, used a fresh process per judgement step, and never named 7789", () => {
    for (const r of results) {
      expect(r.ok).toBe(true);
      expect(r.problems).toEqual([]);
      expect(r.startShell.exitedWhileDriverAlive).toBe(true);
      expect(r.caffeinateSeen).toBe(true);
      expect(r.judgementPids).toBe(r.judgementSteps);
      expect(r.has7789).toBe(false);
    }
    expect(results.find((r) => r.name === "full")!.judgementSteps).toBe(4);
  });

  it("leaves no driver process behind and writes the summary and per-scenario files", () => {
    for (const r of results) {
      let alive = true;
      try {
        process.kill(r.driverPid, 0);
      } catch {
        alive = false;
      }
      expect(alive).toBe(false);
      for (const f of ["outcome.json", "commands.log", "driver.log", "alerts.txt", "round-log.md"]) {
        expect(existsSync(join(OUT, r.name, f))).toBe(true);
      }
    }
    const summary = readFileSync(join(OUT, "summary.md"), "utf8");
    for (const n of ["full", "no-fix", "failed-twice", "stop-command"]) expect(summary).toContain(n);
  });
});
