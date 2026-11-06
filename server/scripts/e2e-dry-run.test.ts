import { afterAll, describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dryRunVerdict } from "./e2e-dry-run";

/**
 * M63zl-T3 / FR137, M63zl-AC3 (support): the dry run, started from the command line with a stubbed model, runs the first two test
 * features in turn through the runner against a fresh test server: the first to a pass, the second to a planted failure.
 */

const out = mkdtempSync(join(tmpdir(), "e2e-dry-run-"));
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** The later fields, read from the routine's "Round log format" entry block (Diagnosis through Fix milestone), so a label mismatch fails. */
function routineLaterLabels(): string[] {
  const routine = readFileSync(join(import.meta.dir, "..", "..", ".harness", "e2e", "routine.md"), "utf8");
  const format = routine.slice(routine.indexOf("## Round log format"));
  const labels = format
    .slice(format.indexOf("Entry (one per run):"))
    .split("```")[1]
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => l.slice(2, l.indexOf(": ")));
  return labels.slice(labels.indexOf("Diagnosis"), labels.indexOf("Fix milestone") + 1);
}

describe("e2e dry run verdict (FR137)", () => {
  it("M63zl-AC3: exactly one pass then one fail is as planned; anything else gets a plain failure message", () => {
    expect(dryRunVerdict(["pass", "fail"])).toBeNull();
    for (const outcomes of [["pass", "pass"], ["fail", "fail"], ["fail", "pass"], ["pass"], ["fail"], [], ["pass", "fail", "fail"]] as Array<Array<"pass" | "fail">>) {
      const message = dryRunVerdict(outcomes);
      expect(message).toStartWith("The dry run did not go as planned: it wanted one pass then one fail, and got ");
      expect(message).toContain(outcomes.length > 0 ? outcomes.join(", then ") : "no runs");
    }
  });

  it("M63zl-AC3: importing the script does not start a dry run", () => {
    expect(existsSync(join(out, "round-log.md"))).toBe(false);
  });
});

const NEVER_ROUTES: RegExp[] = [
  /^POST \/v1\/features\/[^/]+\/(try-again|replan|skip|stop|carry-on|plan\/reject)$/,
  /^POST \/v1\/jobs\/[^/]+\/(stop|cancel|delete|throw-away|resume|reject|send-back|package\/(allow|refuse)|library-step\/(allow|refuse)|task-question)$/,
  /^POST \/v1\/jobs\/delete-dead$/,
];

describe("e2e dry run (FR137)", () => {
  it("M63zl-AC3: one pass then one planted fail, two run folders, a two-entry round log, no real-server contact", async () => {
    const child = spawn(process.execPath, ["scripts/e2e-dry-run.ts", "--out-dir", out], { cwd: join(import.meta.dir, ".."), stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? -1)));
    if (code !== 0) console.error(output);
    expect(code).toBe(0);

    const folders = readdirSync(out, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    expect(folders.length).toBe(2);
    const reports = folders.map((f) => readFileSync(join(out, f, "report.md"), "utf8"));
    expect(reports[0]).toContain("- Result: PASS");
    expect(reports[0]).toContain("e2e-front-end-screen");
    expect(reports[1]).toContain("- Result: FAIL");
    expect(reports[1]).toContain("e2e-word-count");
    expect(reports[1]).toContain("The model gave no usable scenario proposal in 3 attempts.");

    // The round log: header, then the two entries in order, the later fields pending.
    const log = readFileSync(join(out, "round-log.md"), "utf8");
    expect(log.startsWith("# Round log: automatic end-to-end fix loop (FR137, FR138)\n")).toBe(true);
    expect(log.split("\n").filter((l) => l.startsWith("## "))).toEqual(["## Run 1", "## Run 2"]);
    const [first, second] = log.split(/^## Run \d+\n/m).slice(1);
    const field = (entry: string, label: string) => entry.split("\n").find((l) => l.startsWith(`- ${label}: `))?.slice(`- ${label}: `.length);
    expect(field(first, "Round")).toBe("0");
    expect(field(first, "Feature")).toBe("e2e-front-end-screen");
    expect(field(first, "Result")).toBe("pass");
    expect(field(second, "Feature")).toBe("e2e-word-count");
    expect(field(second, "Result")).toBe("fail");
    expect(field(second, "Runner's reason")).toContain("The model gave no usable scenario proposal in 3 attempts.");
    expect(field(second, "Runner's reason")).toMatch(/became stuck/);
    expect(field(first, "Run id")).toBe(folders[0]);
    expect(field(second, "Run id")).toBe(folders[1]);
    expect(field(first, "Run folder")).toContain(folders[0]);
    for (const entry of [first, second]) {
      expect(field(entry, "Code commit")).toMatch(/^[0-9a-f]{40}$/);
      expect(field(entry, "Date")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      const later6 = routineLaterLabels();
      expect(later6.length).toBe(6);
      for (const later of later6) {
        expect(field(entry, later)).toBe("-");
      }
    }
    expect(log).not.toContain("Loop ended");

    // Neither run used try again, re-plan, skip or stop, and neither contacted the owner's real server (no --real-url, so no real-server.jsonl).
    for (const f of folders) {
      expect(existsSync(join(out, f, "real-server.jsonl"))).toBe(false);
      const lines = readFileSync(join(out, f, "requests.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
      expect(lines.length).toBeGreaterThan(0);
      for (const r of lines) {
        expect(NEVER_ROUTES.some((re) => re.test(`${r.method} ${r.path}`))).toBe(false);
        expect(r.path).not.toMatch(/retry|try-again|replan|re-plan|skip|stop|cancel/);
      }
    }
    expect(output).not.toContain("--real-url");
  }, 400000);
});
