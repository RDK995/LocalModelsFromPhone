/**
 * M51zzzj (FR96): structure of the Jobs screen's "Delete all dead jobs" button
 * (screens are .tsx, not bun-importable), plus a tie-in to the shared function.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { confirmDeleteDead } from "@/ui/jobDelete";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");

describe("jobs.tsx Delete all dead jobs (FR96)", () => {
  it("M51zzzj-AC2: has the button, one confirmDeleteDead call, no direct deleteDeadJobs, and a message line", () => {
    expect(s.includes("testID=\"jobs-delete-dead\"")).toBe(true);
    expect(s.includes("Delete all dead jobs")).toBe(true);
    expect(s.split("confirmDeleteDead(").length - 1).toBe(1);
    expect(s).toMatch(/confirmDeleteDead\(\s*askWithAlert\([^)]*\),\s*clientRef\.current,\s*filter\s*\)/);
    expect(s.includes("deleteDeadJobs(")).toBe(false);
    expect(s).toMatch(/import\s*\{[^}]*\bconfirmDeleteDead\b[^}]*\}\s*from\s*"@\/ui\/jobDelete"/);
    expect(s).toMatch(/import\s*\{[^}]*\baskWithAlert\b[^}]*\}\s*from\s*"@\/ui\/confirmAlert"/);
    expect(s.includes("testID=\"jobs-delete-dead-message\"")).toBe(true);
    expect(s.includes("{deleteDeadMessage}")).toBe(true);
  });

  it("M51zzzj-AC3: deleted ids leave the list at once and the list is still filtered at render", () => {
    expect(s).toMatch(/setJobs\(\(j\) => withoutJobs\(j, o\.ids\)\)/);
    expect(s.includes("toJobRows(singleJobsOnly(filterJobsByProject(jobs, filter, projects)))")).toBe(true);
  });

  it("M51zzzj-AC2: confirmDeleteDead asks once and sends one request carrying the filter", async () => {
    for (const filter of [null, "demo"]) {
      const sent: Array<string | null> = [];
      let asks = 0;
      const client = {
        deleteDeadJobs: async (f: string | null) => {
          sent.push(f);
          return { deleted: 0, ids: [] as string[] };
        },
      };
      const o = await confirmDeleteDead(async () => { asks += 1; return true; }, client as never, filter);
      expect(asks).toBe(1);
      expect(sent).toEqual([filter]);
      expect(o.kind).toBe("done");
    }
  });
});
