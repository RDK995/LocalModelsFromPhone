import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { HANDOFF_NOTE_MAX_CHARS, buildHandoffNote } from "./featureHandoff";
import type { Feature } from "./featureStore";
import type { Job } from "./jobStore";

const root = mkdtempSync(join(tmpdir(), "handoff-"));
const folder = join(root, "repo");
afterAll(() => rmSync(root, { recursive: true, force: true }));

function git(...args: string[]): string {
  const r = Bun.spawnSync(["git", "-C", folder, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  return r.stdout.toString().trim();
}
function commit(files: Record<string, string>, msg: string): string {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(join(folder, rel, ".."), { recursive: true });
    writeFileSync(join(folder, rel), text);
  }
  git("add", "-A");
  git("commit", "-m", msg);
  return git("rev-parse", "HEAD");
}

const MARK = "SECRET-MARKER";
function job(id: string, n: number, state: Job["state"], base: string, scenarios: string[], extra: Partial<Job> = {}): Job {
  return {
    id,
    request: `Request ${n}`,
    state,
    worktree: { path: join(root, id), branch: `ken-code/${id}`, base_commit: base },
    approved_scenarios: { proposal: { feature: "f", scenarios: scenarios.map((name) => ({ name })) }, feature: "", plain_text: { text: "", steps: [] } },
    stuck: null,
    model_calls: [{ reply: `${MARK}-reply-${id}`, request: `${MARK}-request-${id}` }],
    proposals: [{ proposal: { scenarios: [{ name: `${MARK}-rejected` }] }, decision: { kind: "rejected", note: `${MARK}-note` } }],
    ...extra,
  } as unknown as Job;
}

let base0: string;
const jobs: Job[] = [];
let feature: Feature;

beforeAll(() => {
  mkdirSync(folder, { recursive: true });
  git("init", "-q", "-b", "main");
  base0 = commit({ "src/a.ts": "export function oldThing() {}\nexport const KEEP = 1;\n", "src/b.py": "def old_py():\n    pass\n" }, "base");
  git("branch", "ken-code/feature-x", base0);
  // job 1: adds shout + class + const to a.ts
  git("branch", "ken-code/j1", base0);
  git("checkout", "-q", "ken-code/j1");
  const tip1 = commit({ "src/a.ts": "export function oldThing() {}\nexport const KEEP = 1;\nexport function shout(s: string) {\n  return s.toUpperCase();\n}\nclass Greeter {}\nexport const LOUD = true;\n" }, "j1");
  // job 2: python
  git("checkout", "-q", "-b", "ken-code/j2", tip1);
  const tip2 = commit({ "src/b.py": "class Fresh:\n    pass\n" }, "j2");
  git("checkout", "-q", "-b", "ken-code/j3", tip2);
  commit({ "src/c.ts": "export function third() {}\n" }, "j3");
  git("checkout", "-q", "main");
  jobs.push(job("j1", 1, "approved", base0, ["Shout works", "Greeter greets"]));
  jobs.push(job("j2", 2, "approved", tip1, ["Fresh exists"]));
  jobs.push(job("j3", 3, "approved", tip2, ["Third works"]));
  feature = {
    id: "x",
    description: "Make a loud greeter",
    questions: [
      { question: "Which language?", options: [], answer: "TypeScript" },
      { question: "Unanswered one?", options: [] },
    ],
    plan: {
      too_big: false,
      jobs: [1, 2, 3, 4, 5].map((n) => ({ title: `Title ${n}`, request: `${MARK}-planreq`, builds_on: [] })),
    },
    earlier_plans: [{ title: `${MARK}-earlier` }],
    jobs: jobs.map((j, i) => ({ id: j.id, title: `Title ${i + 1}` })),
  } as unknown as Feature;
});

describe("buildHandoffNote content", () => {
  it("holds description, answers, job list with states, git facts, scenarios and how the last job ended", async () => {
    const thrown = job("jt", 4, "thrown_away", base0, [MARK]);
    const note = await buildHandoffNote({ folder, feature, jobs: [...jobs.slice(0, 2), { ...thrown, state: "thrown_away" } as Job], nextIndex: 4 });
    expect(HANDOFF_NOTE_MAX_CHARS).toBe(8000);
    expect(note).toContain("Make a loud greeter");
    expect(note).toContain("Q: Which language?");
    expect(note).toContain("A: TypeScript");
    expect(note).not.toContain("Unanswered one?");
    expect(note).toContain("1. Title 1 - approved");
    expect(note).toContain("3. Title 3 - thrown_away");
    expect(note).toContain("4. Title 4 - next");
    expect(note).toContain("5. Title 5 - not made yet");
    expect(note).toContain("src/a.ts (+5 -0)");
    expect(note).toContain("shout");
    expect(note).toContain("Greeter");
    expect(note).toContain("LOUD");
    expect(note).not.toContain("oldThing");
    expect(note).not.toContain("KEEP");
    expect(note).toContain("src/b.py (+1 -1)");
    expect(note).toContain("Fresh");
    expect(note).not.toContain("old_py");
    expect(note).toContain("Shout works");
    expect(note).toContain("Greeter greets");
    expect(note).toContain("Fresh exists");
    expect(note).toContain("Job 3 (Title 3) ended thrown away.");
    expect(note).not.toContain(MARK);
  });

  it("says no questions were asked and that it is the first job", async () => {
    const f = { ...feature, questions: [], jobs: [] } as Feature;
    const note = await buildHandoffNote({ folder, feature: f, jobs: [], nextIndex: 1 });
    expect(note).toContain("No questions were asked.");
    expect(note).toContain("This is the feature's first job.");
    expect(note).toContain("1. Title 1 - next");
    expect(note).not.toContain(MARK);
  });

  it("names the reason when the last job is stuck", async () => {
    const stuck = job("js", 3, "stuck", base0, [], { stuck: { reason: "checks kept failing", failing_check: null, output: MARK, steps_tried: [] } });
    const note = await buildHandoffNote({ folder, feature, jobs: [jobs[0], stuck], nextIndex: 3 });
    expect(note).toContain("ended stuck: checks kept failing.");
    expect(note).not.toContain(MARK);
  });
});

describe("buildHandoffNote last job ending", () => {
  it("says an approved job with an already_done event was already done, with no commit", async () => {
    const done = job("jd", 3, "approved", base0, [], { events: [{ at: "2026-10-20T10:00:00.000Z", kind: "already_done", detail: "Already done" }] } as Partial<Job>);
    const note = await buildHandoffNote({ folder, feature, jobs: [jobs[0], done], nextIndex: 3 });
    expect(note).toContain("ended already done by earlier work (no commit was made).");
    expect(note).not.toContain("ended approved at sign-off.");
  });

  it("still says an approved job without an already_done event ended approved at sign-off", async () => {
    const signed = job("js2", 3, "approved", base0, [], { events: [{ at: "2026-10-20T10:00:00.000Z", kind: "approved" }] } as Partial<Job>);
    const note = await buildHandoffNote({ folder, feature, jobs: [jobs[0], signed], nextIndex: 3 });
    expect(note).toContain("ended approved at sign-off.");
    expect(note).not.toContain("already done");
  });
});

describe("buildHandoffNote size cap", () => {
  const full = () => buildHandoffNote({ folder, feature, jobs, nextIndex: 4 });

  it("shortens job 1 first and keeps the latest job's file list", async () => {
    const whole = await full();
    const cap = whole.length - 30;
    const note = await buildHandoffNote({ folder, feature, jobs, nextIndex: 4 }, cap);
    expect(note.length).toBeLessThanOrEqual(cap);
    expect(note).toContain("Job 1 (Title 1): approved — details shortened to fit.");
    expect(note).not.toContain("src/a.ts");
    expect(note).toContain("src/b.py");
    expect(note).toContain("src/c.ts");
  });

  it("shortens job 2 too, before job 3", async () => {
    const whole = await full();
    const one = await buildHandoffNote({ folder, feature, jobs, nextIndex: 4 }, whole.length - 30);
    const cap = one.length - 20;
    const note = await buildHandoffNote({ folder, feature, jobs, nextIndex: 4 }, cap);
    expect(note.length).toBeLessThanOrEqual(cap);
    expect(note).toContain("Job 2 (Title 2): approved — details shortened to fit.");
    expect(note).not.toContain("src/b.py");
    expect(note).toContain("src/c.ts");
  });

  it("cuts to the cap when even the fixed parts do not fit", async () => {
    const note = await buildHandoffNote({ folder, feature, jobs, nextIndex: 4 }, 60);
    expect(note.length).toBeLessThanOrEqual(60);
    expect(note.endsWith("…")).toBe(true);
  });
});
