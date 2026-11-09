import { describe, it, expect } from "bun:test";
import { readdirSync } from "fs";
import { join } from "path";
import { acceptPlanReply } from "./planAccept";
import { contextFor, gateLost, loadAcceptedIds, loadPlanReplyFixtures, replayAll, scoreLine } from "./planReplay";

const DIR = join(import.meta.dir, "../../fixtures/plan-replies");
const fixtures = loadPlanReplyFixtures(join(DIR, "replies"));
const accepted = loadAcceptedIds(join(DIR, "accepted.json"));

describe("FR179: plan reply replay", () => {
  it("replays every committed reply and loses none from the accepted list", () => {
    const results = replayAll(fixtures);
    console.log(scoreLine(results));
    for (const r of results) if (r.verdict === "rejected") console.log(`${r.id}: ${r.reason}`);
    expect(results.length).toBe(readdirSync(join(DIR, "replies")).filter((f) => f.endsWith(".json")).length);
    expect(scoreLine(results)).toMatch(/^accepted \d+ of \d+, \d+ context incomplete$/);
    expect(gateLost(results, accepted)).toEqual([]);
  });

  it("loses a listed reply when the accept step is broken", () => {
    const broken = replayAll(fixtures, () => ({ ok: false, reasons: ["broken"] }));
    expect(gateLost(broken, accepted).length).toBeGreaterThan(0);
    const dropped = replayAll(fixtures, (c, ctx) => {
      const r = acceptPlanReply(c, ctx);
      return r.ok ? { ...r, tasks: r.tasks.map((t) => ({ ...t, scenarios: [] })) } : r;
    });
    expect(scoreLine(dropped)).toMatch(/^accepted \d+ of /);
  });

  it("does not lose anything when a reply is newly accepted", () => {
    const all = replayAll(fixtures, (c, ctx) => ({ ok: true, tasks: [], acceptedCount: 0, events: [] }));
    expect(gateLost(all, accepted)).toEqual([]);
  });

  it("counts a listed id with no fixture as lost, and a throw as rejected", () => {
    const results = replayAll(fixtures, () => {
      throw new Error("boom");
    });
    const complete = results.find((r) => r.verdict === "rejected");
    expect(complete?.reason).toBe("The model call failed: boom");
    expect(gateLost(results, ["zzz-no-such-fixture"])).toEqual(["zzz-no-such-fixture"]);
  });

  it("contextFor names what is missing", () => {
    const base = fixtures.find((f) => f.step === "plan" && f.missing.every((m) => m === "tsconfig.json content") && f.context.files !== null && f.context.language !== null);
    if (base === undefined) throw new Error("no complete plan fixture");
    expect("incomplete" in contextFor(base)).toBe(false);
    const earlier = contextFor({ ...base, missing: ["files committed by earlier tasks"] });
    expect("incomplete" in earlier && earlier.incomplete).toEqual(["files committed by earlier tasks"]);
    expect("incomplete" in contextFor({ ...base, missing: ["tsconfig.json content"] })).toBe(false);
    const cmds = contextFor({ ...base, context: { ...base.context, allowed_unit_commands: ["something else"] } });
    expect("incomplete" in cmds && cmds.incomplete).toContain("project commands");
  });
});
