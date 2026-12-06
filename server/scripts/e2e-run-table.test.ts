import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildRunTable, writeRunTable } from "./e2e-run-table";

const TOKEN = "sk-FAKE-TOKEN-9f8e7d6c";
const R1 = "2026-11-07T10-00-00-000Z-aaa111";
const R2 = "2026-11-07T11-00-00-000Z-bbb222";
const R3 = "2026-11-07T12-00-00-000Z-ccc333";

let root: string;
let ev: string;
let log: string;

const report = (result: string, commit: string, reason: string, stages: string[]) =>
  `# End-to-end run: e2e-front-end-screen\n\n- Feature: e2e-front-end-screen (feature abc)\n- Code commit: ${commit}\n- Result: ${result}\n- Where it stopped: at job j1\n- The server's reason: ${reason}\n\n## How long each stage took\n\n${stages.map((s) => `- ${s}: 1.0 s`).join("\n")}\n- total: 9.0 s\n\n## Jobs\n\n- j1\n`;

const entry = (n: number, round: number, runId: string, milestone: string) =>
  `## Run ${n}\n- Round: ${round}\n- Feature: e2e-front-end-screen\n- Run id: ${runId}\n- Run folder: .harness/evidence/e2e/${runId}/\n- Code commit: ${"f".repeat(40)}\n- Result: fail\n- Runner's reason: x\n- Fix milestone: ${milestone}\n- Date: d\n`;

const jobFile = (id: string, sd: number, fc: number, mc: number, rg: number, extra: object = {}) =>
  JSON.stringify({
    model_calls: [...Array(sd).fill({ step: "step_definitions", request: { messages: [{ content: TOKEN }] } }), { step: "proposal" }],
    events: [
      ...Array(fc).fill({ kind: "step_file_checks" }),
      ...Array(mc).fill({ kind: "step_match_check" }),
      ...Array(rg).fill({ kind: "red_gate" }),
      { kind: "created" },
    ],
    ...extra,
  });

/** A table line's cells: split on unescaped pipes, outer edges dropped, each trimmed. */
const cellsOf = (line: string) => line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());

function mk(runId: string, files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) {
    const p = join(ev, runId, name);
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, text);
  }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "run-table-"));
  ev = join(root, "e2e");
  mkdirSync(ev);
  log = join(root, "round-log.md");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("run table", () => {
  test("M63zzg-AC1: one row per run, oldest first, with every named column and the summary", () => {
    // written out of order on purpose
    mk(R2, {
      "report.md": report("FAIL", "b".repeat(40), "stuck here", ["project", "plan", "jobs"]),
      "feature.json": JSON.stringify({ project: "e2e-front-end-screen" }),
      "jobs/b-job.json": jobFile("b", 1, 1, 0, 0),
      "jobs/a-job.json": jobFile("a", 8, 4, 2, 1),
      "diagnosis.json": JSON.stringify({ fix_kind: "code" }),
    });
    mk(R1, {
      "report.md": report("PASS", "a".repeat(40), "", ["project", "plan"]),
      "feature.json": JSON.stringify({ project: "e2e-front-end-screen" }),
    });
    writeFileSync(log, `# Round log\n\n${entry(1, 0, R1, "M63zza (first fix), M1")}\n${entry(2, 1, R2, "M63zzb, M2")}`);
    const out = buildRunTable(ev, log);
    const rows = out.split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain(R1);
    expect(rows[1]).toContain(R2);
    expect(rows[0]).toContain("2026-11-07 10:00:00Z");
    expect(rows[0]).toContain("aaaaaaaa");
    const c2 = rows[1].split(" | ");
    expect(c2).toContain("e2e-front-end-screen");
    expect(c2).toContain("1"); // round
    expect(c2).toContain("bbbbbbbb");
    expect(c2).toContain("M63zza"); // fix tested: the previous entry's
    expect(c2).toContain("M63zzb"); // fix planned: its own
    expect(c2).toContain("FAIL");
    expect(c2).toContain("jobs"); // stage reached
    expect(c2).toContain("at job j1");
    expect(c2).toContain("stuck here");
    expect(c2).toContain("a-job sd8 fc4 mc2 rg1; b-job sd1 fc1 mc0 rg0");
    expect(c2[c2.length - 1]).toBe("code |");
    expect(cellsOf(rows[1]).at(-1)).toBe("code");
    expect(out).toContain("- Runs: 2");
    expect(out).toContain("- Passes: 1");
    expect(out).toContain("- Fails: 1");
    expect(out).toContain("- Most common stop stage: jobs (1)");
  });

  test("M63zzg-AC2: missing or malformed files give empty cells, non-run folders are skipped, and cells stay on one line", () => {
    mk(R1, { "feature.json": "{not json", "jobs/x.json": "nope" }); // no report.md, no diagnosis, no log entry
    mk(R2, { "report.md": report("FAIL", "b".repeat(40), "line one | line two", ["project"]) });
    for (const d of ["driver", "dry-run", "practice", "stdout"]) mk(d, { "report.md": report("PASS", "c".repeat(40), "", ["project"]) });
    writeFileSync(join(ev, "stray.txt"), "x");
    writeFileSync(log, `# Round log\n\n${entry(1, 0, R2, "-")}`);
    const out = buildRunTable(ev, log);
    const rows = out.split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows.length).toBe(2);
    expect(out).not.toContain("driver");
    for (const d of ["dry-run", "practice", "stdout"]) expect(out).not.toContain(d);
    const lines = out.split("\n");
    const divider = lines.findIndex((l) => l.startsWith("| ---"));
    expect(lines.slice(divider + 1).filter((l) => l !== "").every((l) => l.startsWith("| 2026-"))).toBe(true);
    expect(rows[0].split(" | ").slice(1).every((c) => c.replace(/ \|$/, "") === "")).toBe(true);
    const header = out.split("\n").find((l) => l.startsWith("| Run id"))!;
    const width = cellsOf(header).length;
    expect(width).toBe(13);
    for (const r of rows) expect(cellsOf(r).length).toBe(width);
    expect(cellsOf(rows[0]).slice(1).every((c) => c === "")).toBe(true);
    expect(rows[1]).toContain("line one \\| line two");
    expect(buildRunTable(join(root, "nothing"), join(root, "no-log.md"))).toContain("- Runs: 0");
  });

  test("M63zzg-AC2: a line break or pipe in a value keeps the run on exactly one table line", () => {
    mk(R1, {
      "report.md": report("FAIL", "a".repeat(40), "plain", ["project"]),
      "feature.json": JSON.stringify({ project: "front\nend|screen" }),
      "diagnosis.json": JSON.stringify({ fix_kind: "code\r\nand|prompt\rmore" }),
    });
    writeFileSync(log, `# Round log\n\n${entry(1, 0, R1, "M7")}`);
    const out = buildRunTable(ev, log);
    const lines = out.split("\n");
    const rows = lines.filter((l) => l.includes(R1));
    expect(rows.length).toBe(1);
    expect(rows[0].startsWith("| ") && rows[0].endsWith(" |")).toBe(true);
    // the halves of each broken value never start a line of their own
    expect(lines.some((l) => l.startsWith("end") || l.startsWith("and") || l.startsWith("more"))).toBe(false);
    expect(lines.filter((l) => l.startsWith("|")).length).toBe(3); // header, divider, one run
    const c = cellsOf(rows[0]);
    expect(c.length).toBe(13);
    expect(c[1]).toBe("front end\\|screen");
    expect(c[12]).toBe("code and\\|prompt more");
    expect(rows[0]).not.toMatch(/[\r\n]/);
  });

  test("M63zzg-AC1: code commit falls back to the round-log entry when report.md has none", () => {
    mk(R1, { "feature.json": JSON.stringify({ project: "p" }) }); // no report.md
    writeFileSync(log, `# Round log\n\n${entry(1, 0, R1, "M7")}`);
    const row = buildRunTable(ev, log).split("\n").find((l) => l.includes(R1))!;
    expect(cellsOf(row)[3]).toBe("ffffffff");
  });

  test("M63zzg-AC3: two builds are byte-identical and a planted token never appears", () => {
    mk(R3, {
      "report.md": report("FAIL", "d".repeat(40), "boom", ["project", "plan"]),
      "runner.log": `token ${TOKEN}\n`,
      "requests.jsonl": `{"authorization":"Bearer ${TOKEN}"}\n`,
      "jobs/j.json": jobFile("j", 2, 1, 0, 0, { request: { body: TOKEN } }),
    });
    writeFileSync(log, `# Round log\n\n${entry(1, 0, R3, "M9")}`);
    const a = buildRunTable(ev, log);
    const b = buildRunTable(ev, log);
    expect(a).toBe(b);
    expect(a).not.toContain(TOKEN);
    expect(a).toContain("j sd2 fc1 mc0 rg0");
    const out = join(root, "table.md");
    expect(writeRunTable(ev, log, out)).toBe(out);
    expect(readFileSync(out, "utf8")).toBe(a);
  });

  // M63zzn: the "Stage reached" cell comes from the report's "Where it stopped" line; lastStage is the fallback.
  const stopReport = (stopLine: string | undefined, stages: string[], result = "FAIL") =>
    `# End-to-end run: e2e-front-end-screen\n\n- Feature: e2e-front-end-screen (feature abc)\n- Code commit: ${"a".repeat(40)}\n- Result: ${result}\n${stopLine === undefined ? "" : `${stopLine}\n`}- The server's reason: boom\n\n## How long each stage took\n\n${stages.map((s) => `- ${s}: 1.0 s`).join("\n")}\n- total: 9.0 s\n\n## Jobs\n\n- j1\n`;

  /** The "Stage reached" cell (column 8, zero-based 7) of a single run whose report has the given "Where it stopped" line. */
  const stageCell = (stopLine: string | undefined, stages = ["project", "plan"]) => {
    mk(R1, { "report.md": stopReport(stopLine, stages) });
    const row = buildRunTable(ev, join(root, "no-log.md")).split("\n").find((l) => l.includes(R1))!;
    return cellsOf(row)[7];
  };

  test("M63zzn-AC1: a 'while the jobs were running' stop gives stage jobs, not the last finished stage", () => {
    expect(stageCell('- Where it stopped: while the jobs were running, at job j1, with the feature in state "jobs"')).toBe("jobs");
  });

  test("M63zzn-AC1: an 'in the <name> stage' stop gives that stage name", () => {
    expect(stageCell('- Where it stopped: in the verify stage, with the feature in state "verify"')).toBe("verify");
    expect(stageCell('- Where it stopped: in the plan stage, with the feature in state "plan"', ["project"])).toBe("plan");
    expect(stageCell('- Where it stopped: in the my_stage-2 stage, with the feature in state "x"')).toBe("my_stage-2");
  });

  test("M63zzn-AC1: a stop that did not stop early gives stage done", () => {
    expect(stageCell("- Where it stopped: it did not stop early; the feature reached done", ["project", "plan"])).toBe("done");
  });

  test("M63zzn-AC1: other stop text and a report with no 'Where it stopped' line fall back to the last finished stage", () => {
    expect(stageCell("- Where it stopped: at job j1")).toBe("plan");
    expect(stageCell("- Where it stopped: somewhere odd, with words")).toBe("plan");
    expect(stageCell(undefined)).toBe("plan");
  });

  test("M63zzn-AC1: the 'Most common stop stage' summary counts the new stage values", () => {
    const stop = '- Where it stopped: while the jobs were running, at job j1, with the feature in state "jobs"';
    mk(R1, { "report.md": stopReport(stop, ["project", "plan"]) });
    mk(R2, { "report.md": stopReport(stop, ["project", "plan"]) });
    mk(R3, { "report.md": stopReport("- Where it stopped: at job j1", ["project", "plan"]) });
    const out = buildRunTable(ev, join(root, "no-log.md"));
    expect(out).toContain("- Most common stop stage: jobs (2)");
  });

  test("M63zzn-AC1: the CLI writes a table with stage jobs and counts it in the summary", () => {
    mk(R1, { "report.md": stopReport('- Where it stopped: while the jobs were running, at job j1, with the feature in state "jobs"', ["project", "plan"]) });
    const out = join(root, "table.md");
    const serverDir = join(import.meta.dir, "..");
    const run = Bun.spawnSync([process.execPath, "run", "scripts/e2e-run-table.ts", "--evidence-dir", ev, "--round-log", join(root, "no-log.md"), "--out", out], {
      cwd: serverDir,
    });
    expect(run.exitCode).toBe(0);
    const text = readFileSync(out, "utf8");
    const row = text.split("\n").find((l) => l.includes(R1))!;
    expect(cellsOf(row)[7]).toBe("jobs");
    expect(text).toContain("- Most common stop stage: jobs (1)");
  });

  // FR198 (5): the "Resumed from" cell comes from the report's "- Resumed from:" line; empty for a fresh run.
  test("M63zzzz-AC4: the Resumed from column shows the report's resume line, and is empty for a fresh run", () => {
    const RESUMED = "2026-11-10T10-31-13-818Z-9hursh at job 1 task 2";
    mk(R1, { "report.md": report("FAIL", "a".repeat(40), "boom", ["project"]).replace("- Result: FAIL\n", `- Result: FAIL\n- Resumed from: ${RESUMED}\n`) });
    mk(R2, { "report.md": report("FAIL", "b".repeat(40), "boom", ["project"]) });
    const out = buildRunTable(ev, join(root, "no-log.md"));
    const header = cellsOf(out.split("\n").find((l) => l.startsWith("| Run id"))!);
    expect(header[11]).toBe("Resumed from");
    expect(header[12]).toBe("fix_kind");
    const rowOf = (id: string) => cellsOf(out.split("\n").find((l) => l.includes(id))!);
    expect(rowOf(R1)[11]).toBe(RESUMED);
    expect(rowOf(R2)[11]).toBe("");
  });
  // FR225: a run with helped answers reads "FAIL (helped N)" in the Result cell and still counts as a fail.
  test("M63zzzzzh-AC1: the Result cell shows FAIL (helped N) from the report; PASS and FAIL rows are unchanged", () => {
    mk(R1, { "report.md": report("PASS", "a".repeat(40), "", ["project"]) });
    mk(R2, { "report.md": report("FAIL", "b".repeat(40), "boom", ["project"]) });
    mk(R3, { "report.md": report("FAIL (helped 1)", "c".repeat(40), "boom", ["project"]) });
    const out = buildRunTable(ev, join(root, "no-log.md"));
    const rowOf = (id: string) => cellsOf(out.split("\n").find((l) => l.includes(id))!);
    expect(rowOf(R1)[6]).toBe("PASS");
    expect(rowOf(R2)[6]).toBe("FAIL");
    expect(rowOf(R3)[6]).toBe("FAIL (helped 1)");
    expect(out).toContain("- Passes: 1");
    expect(out).toContain("- Fails: 2");
  });
});
