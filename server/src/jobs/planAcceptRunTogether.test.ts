import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";
import type { PlanReplyFixture } from "../../scripts/plan-replay-collect";

/** M63zzzzn-AC1/AC2: FR210 (1), (5). */
const REQUEST =
  "The src/ folder is still empty (just a .gitkeep), so I need a minimal SvelteKit bootstrap in place before Tailwind can be wired up. Initialize the basic SvelteKit structure (svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte), then install tailwindcss, postcss, and autoprefixer as dev dependencies with bun, create tailwind.config.js and postcss.config.js at the project root, and add the @tailwind base/components/utilities directives to a new src/app.css that gets imported in the layout so it loads on every page.";

const ctx = (over: Partial<PlanAcceptContext> = {}): PlanAcceptContext => ({
  mode: "plan",
  redGreen: false,
  runner: "bun test",
  approvedScenarioNames: [],
  approvedScenarios: [],
  checkUnitCommand: () => ({ ok: true as const }),
  files: { root: "/rt/project", exists: (p) => p === "src/x.test.ts", readText: () => undefined },
  ...over,
});
const task = (goal: string, files: string[]): object => ({ goal, files, scenarios: [] });
const reply = (tasks: object[]): string => JSON.stringify({ tasks });
const JOINED = "vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.csstailwind.config.jspostcss.config.jspackage.json";

describe("the fixture's run-together entry", () => {
  it("is sent back with the exact reason", () => {
    const dir = join(import.meta.dir, "../../fixtures/plan-replies/replies");
    const fx = JSON.parse(readFileSync(join(dir, "2026-11-11T21-18-17-225Z-ac098s__27d00832__plan-1.json"), "utf8")) as PlanReplyFixture;
    // the fixture saved no unit commands, so planReplay's contextFor calls it incomplete; build the rest of the context from it
    const files = new Set(fx.context.files ?? []);
    const r = acceptPlanReply(
      fx.reply,
      ctx({
        redGreen: fx.context.task_rule === "red_green",
        approvedScenarioNames: fx.context.approved_scenario_names,
        approvedScenarios: fx.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
        trackedFiles: files,
        files: { root: "/plan-replay/project", exists: (p) => files.has(p), readText: () => undefined },
        request: REQUEST,
      }),
    );
    expect(r).toEqual({ ok: false, reasons: [`Task 1 lists "${JOINED}", which looks like several file names joined together; list each file separately.`] });
  });
});

describe("a covered entry is cut apart", () => {
  it("plan mode: separate names and one plan_paths_split event, first in the list", () => {
    const r = acceptPlanReply(reply([task("Bootstrap", ["vite.config.ts.src/app.html"])]), ctx({ request: "vite.config.ts src/app.html" }));
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    expect(r.tasks[0].files).toEqual(["vite.config.ts", "src/app.html"]);
    const ev = r.events.filter((e) => e.kind === "plan_paths_split");
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toBe(`task 1: "vite.config.ts.src/app.html" -> vite.config.ts, src/app.html`);
    expect(r.events[0].kind).toBe("plan_paths_split");
  });
  it("split mode applies the same check", () => {
    const parent = ["a.ts", "b.ts"];
    const cut = acceptPlanReply(reply([task("Do a", ["a.ts"]), task("Do b", ["b.ts.src/x.test.tsa.ts"])]), ctx({ mode: "split", parentTaskFiles: parent }));
    expect(cut.ok).toBe(false);
    const bad = acceptPlanReply(reply([task("Do a", ["a.ts"]), task("Do b", ["b.ts.zzz/c.ts"])]), ctx({ mode: "split", parentTaskFiles: parent }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reasons[0]).toContain("looks like several file names joined together");
  });
  it("split mode cuts a covered entry apart", () => {
    const r = acceptPlanReply(
      reply([task("Do a", ["a.ts"]), task("Do b", ["b.ts"]), task("Do both again", ["a.tsb.ts"])]),
      ctx({ mode: "split", parentTaskFiles: ["a.ts", "b.ts"] }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = r.events.filter((e) => e.kind === "plan_paths_split");
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toBe(`task 3: "a.tsb.ts" -> a.ts, b.ts`);
    expect(r.tasks[2].files).toEqual(["a.ts", "b.ts"]);
  });
});

describe("ordinary entries are untouched", () => {
  it("domain.ts beside main.ts, src/index.ts beside index.ts, foo.test.ts", () => {
    const r = acceptPlanReply(reply([task("a", ["main.ts", "domain.ts"]), task("b", ["src/index.ts", "index.ts"]), task("c", ["foo.ts"])]), ctx());
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.events.filter((e) => e.kind === "plan_paths_split").length).toBe(0);
  });
});
