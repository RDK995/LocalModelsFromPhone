import { describe, it, expect } from "bun:test";
import { acceptPlanReply, type PlanAcceptContext } from "./planAccept";

/** M63zzzzn-AC3: FR210 (2), (5)(d). */

const REQUEST =
  "The src/ folder is still empty (just a .gitkeep), so I need a minimal SvelteKit bootstrap in place before Tailwind can be wired up. Initialize the basic SvelteKit structure (svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte), then install tailwindcss, postcss, and autoprefixer as dev dependencies with bun, create tailwind.config.js and postcss.config.js at the project root, and add the @tailwind base/components/utilities directives to a new src/app.css that gets imported in the layout so it loads on every page.";

const ctx = (over: Partial<PlanAcceptContext> = {}): PlanAcceptContext => ({
  mode: "plan",
  redGreen: false,
  runner: "bun test",
  approvedScenarioNames: [],
  approvedScenarios: [],
  checkUnitCommand: () => ({ ok: true as const }),
  files: { root: "/req-files/project", exists: () => false, readText: () => undefined },
  request: REQUEST,
  ...over,
});

const task = (goal: string, files: string[]): object => ({ goal, files: [...files, "src/x.test.ts"], test_file: "src/x.test.ts", unit_test_command: "bun test src/x.test.ts", scenarios: [] });
const reply = (tasks: object[]): string => JSON.stringify({ tasks });
const added = (r: ReturnType<typeof acceptPlanReply>) => (r.ok ? r.events.filter((e) => e.kind === "plan_files_added" && (e.detail.includes("request") || e.detail.includes("not placed"))) : []);

describe("files the request names are added to the plan", () => {
  it("adds the request's paths to the only task, with one event", () => {
    const r = acceptPlanReply(reply([task("Bootstrap SvelteKit", ["svelte.config.js"])]), ctx());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const f of ["svelte.config.js", "vite.config.ts", "src/app.html", "src/routes/+layout.svelte"]) expect(r.tasks[0].files).toContain(f);
    for (const f of [".gitkeep", "src/", "@tailwind"]) expect(r.tasks[0].files).not.toContain(f);
    const ev = added(r);
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toContain("(named in the job's request)");
    expect(ev[0].detail).toContain("vite.config.ts added to task 1");
  });

  it("places a path on the task whose goal names it and leaves an unnamed one unplaced", () => {
    const r = acceptPlanReply(
      reply([task("Set up the config", ["svelte.config.js"]), task("Write src/other.ts and the layout", ["src/app.html"])]),
      ctx({ request: "Make vite.config.ts, src/app.html and src/other.ts, svelte.config.js" }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[1].files).toContain("src/other.ts");
    expect(r.tasks[0].files).not.toContain("vite.config.ts");
    expect(r.tasks[1].files).not.toContain("vite.config.ts");
    const ev = added(r);
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toContain("src/other.ts added to task 2 (named in the job's request)");
    expect(ev[0].detail).toContain("vite.config.ts not placed (no task's goal names it)");
  });

  it("adds nothing in split mode", () => {
    const r = acceptPlanReply(
      reply([task("Do a", ["svelte.config.js"]), task("Do b", ["src/b.ts"])]),
      ctx({ mode: "split", parentTaskFiles: ["svelte.config.js", "src/b.ts", "src/x.test.ts"] }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(added(r).length).toBe(0);
    expect(r.tasks.flatMap((t) => t.files).sort()).toEqual(["src/b.ts", "src/x.test.ts", "src/x.test.ts", "svelte.config.js"]);
  });

  it("adds nothing with no request or an empty one, and records no event", () => {
    for (const request of [undefined, ""]) {
      const r = acceptPlanReply(reply([task("Bootstrap", ["svelte.config.js"])]), ctx({ request }));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.tasks[0].files).toEqual(["svelte.config.js", "src/x.test.ts"]);
      expect(added(r).length).toBe(0);
    }
  });

  it("adds nothing for a path a task already lists, in another spelling", () => {
    const r = acceptPlanReply(reply([task("x", ["./vite.config.ts"])]), ctx({ request: "Edit vite.config.ts" }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(added(r).length).toBe(0);
  });
});
