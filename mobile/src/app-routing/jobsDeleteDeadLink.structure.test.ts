/**
 * M51zzzm (FR98, FR99 wording for the link; FR96 behaviour unchanged): the Jobs
 * screen's "Delete all dead jobs" is a small text link after the last job, in the
 * FlatList footer, shown whether or not the filter has jobs. Screens are .tsx, not
 * bun-importable, so this reads the source as text; behaviour goes through the
 * shared function in @/ui/jobDelete.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { confirmDeleteDead, deleteDeadPrompt } from "@/ui/jobDelete";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");

/** Source from the first `start` token up to (not including) the first `end` token after it. */
function region(src: string, start: string, end: string): string {
  const from = src.indexOf(start);
  if (from < 0) return "";
  const to = src.indexOf(end, from + start.length);
  return to < 0 ? src.slice(from) : src.slice(from, to);
}

const header = region(s, "ListHeaderComponent={", "ListFooterComponent=");
const footer = region(s, "ListFooterComponent={", "renderItem=");

/** The numeric fontSize declared for a named entry in the StyleSheet. */
function fontSizeOf(name: string): number {
  const m = s.match(new RegExp(`${name}:\\s*\\{[^}]*fontSize:\\s*(\\d+)`));
  if (!m) throw new Error(`no fontSize for ${name}`);
  return Number(m[1]);
}

describe("jobs.tsx Delete all dead jobs link (FR98)", () => {
  it("M51zzzm-AC1: the delete-all control is in the footer, not the header, and the message moves with it", () => {
    expect(header.length).toBeGreaterThan(0);
    expect(footer.length).toBeGreaterThan(0);
    expect(header.includes("testID=\"jobs-delete-dead\"")).toBe(false);
    expect(header.includes("Delete all dead jobs")).toBe(false);
    expect(footer.includes("testID=\"jobs-delete-dead\"")).toBe(true);
    expect(footer.includes("Delete all dead jobs")).toBe(true);
    expect(footer.includes("testID=\"jobs-delete-dead-message\"")).toBe(true);
  });

  it("M51zzzm-AC1: the footer link is a text link, not a full-width button", () => {
    expect(footer.includes("styles.button")).toBe(false);
    expect(footer.includes("buttonPrimary")).toBe(false);
    expect(footer.includes("backgroundColor")).toBe(false);
    expect(footer.includes("styles.link")).toBe(true);
    expect(footer.includes("styles.linkText")).toBe(true);
    expect(fontSizeOf("linkText")).toBeLessThan(fontSizeOf("buttonText"));
  });

  it("M51zzzm-AC1: the footer is not conditional on there being jobs and the empty component stays", () => {
    expect(s.split("ListFooterComponent=").length - 1).toBe(1);
    const beforeJsx = footer.slice(0, footer.indexOf("<"));
    expect(beforeJsx.includes("rows.length")).toBe(false);
    expect(beforeJsx.includes("emptyMessage")).toBe(false);
    expect(beforeJsx.includes("&&")).toBe(false);
    expect(beforeJsx.includes("?")).toBe(false);
    expect(s.includes("ListEmptyComponent=")).toBe(true);
  });

  it("M51zzzm-AC2: the footer link runs the same handler, and confirmDeleteDead is still called once with the filter", () => {
    expect(footer.includes("onPress={handleDeleteDead}")).toBe(true);
    expect(s.split("confirmDeleteDead(").length - 1).toBe(1);
    expect(s).toMatch(/confirmDeleteDead\(\s*askWithAlert\([^)]*\),\s*clientRef\.current,\s*filter\s*\)/);
  });

  it("M51zzzm-AC2: confirmDeleteDead asks once, names the filter, sends one filtered request, and reports the count", async () => {
    const sent: Array<[string | null, boolean | undefined]> = [];
    const prompts: string[] = [];
    const client = {
      deleteDeadJobs: async (project: string | null, confirm?: boolean) => {
        sent.push([project, confirm]);
        return { deleted: 2, ids: ["a", "b"] };
      },
    };
    const o = await confirmDeleteDead(async (p) => { prompts.push(p); return true; }, client as never, "demo");
    expect(prompts).toEqual([deleteDeadPrompt("demo")]);
    expect(prompts[0].includes("demo")).toBe(true);
    expect(sent.filter(([p]) => p === "demo").length).toBe(1);
    expect(sent.length).toBe(1);
    expect(o).toEqual({ kind: "done", count: 2, ids: ["a", "b"], message: "Deleted 2 dead jobs." });
  });

  it("M51zzzm-AC2: with no dead jobs the request names the one project and the no-dead-jobs wording shows (FR111)", async () => {
    const sent: Array<string | null> = [];
    const client = {
      deleteDeadJobs: async (project: string | null) => {
        sent.push(project);
        return { deleted: 0, ids: [] as string[] };
      },
    };
    const o = await confirmDeleteDead(async () => true, client as never, "demo");
    expect(sent).toEqual(["demo"]);
    expect(o).toEqual({ kind: "done", count: 0, ids: [], message: "There are no dead jobs to delete." });
  });

  it("M51zzzm-AC2: declining the confirmation sends nothing", async () => {
    let requests = 0;
    const client = {
      deleteDeadJobs: async () => {
        requests += 1;
        return { deleted: 0, ids: [] as string[] };
      },
    };
    const o = await confirmDeleteDead(async () => false, client as never, "demo");
    expect(o).toEqual({ kind: "declined" });
    expect(requests).toBe(0);
  });
});
