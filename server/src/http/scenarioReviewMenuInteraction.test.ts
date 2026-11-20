import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** M63zzzb-T3 (FR172 (5), AC171 (e)): a "needs a browser" review objection to a menu-only scenario that opens, types or clicks is set aside by code. */

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "scenario-review-menu-interaction-"));
dirs.push(base);

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { jobsDir, worktreesDir: join(base, "worktrees"), featuresDir: join(base, "features"), checkMenu: true },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 10000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}, wanted ${what}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const MENU_NAME = "The page shows Ada";
const menuScenario = {
  name: MENU_NAME,
  label: "new",
  given: [pick("the project folder has a package.json")],
  when: [pick("I open the page {string}", "src/index.html"), pick("I type {string} into {string}", "Ada", "input[type=text]"), pick("I click {string}", "button[type=submit]")],
  then: [pick("the element {string} has the text {string}", "#result", "Ada")],
};
const libraryScenario = { ...menuScenario, name: "The page greets", when: [pick("I open the page {string}", "src/index.html"), pick("I greet them")] };
const lookScenario = { ...menuScenario, name: "The files are listed", when: [pick("I look at the project files")], then: [pick("the file {string} exists", "package.json")] };
const proposal = (...scenarios: unknown[]) => JSON.stringify({ feature: "Page", scenarios });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const fail = (scenario: string, reason: string, untestable?: boolean) =>
  JSON.stringify({ verdict: "fail", reasons: [{ scenario, reason, ...(untestable ? { untestable: true } : {}) }] });
const RULE7 = "(7) the page needs a real browser to be proven";
const SET_ASIDE = "scenario_review_browser_objection_set_aside";

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;

async function start(script: string[]): Promise<string> {
  replies.length = 0;
  requests.length = 0;
  replies.push(...script);
  const res = await post("/v1/jobs", { project: "demo", request: "add a page" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const waiting = (id: string) => waitFor(`/v1/jobs/${id}`, (j) => j.state === "waiting_for_you" || j.state === "stuck", "waiting_for_you or stuck");
const setAsides = (id: string) => onDisk(id).events.filter((e: any) => e.kind === SET_ASIDE);

describe("M63zzzb FR172 (5): a browser objection to a menu interaction scenario is set aside", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("(1) the only reason cites rule (7): the review passes, the scenario is kept, one event", async () => {
    const id = await start([noQuestions, proposal(menuScenario), fail(MENU_NAME, RULE7)]);
    const shown = await waiting(id);
    expect(shown.state).toBe("waiting_for_you");
    expect(requests.filter(isReview)).toHaveLength(1);
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual([MENU_NAME]);
    expect(shown.proposals[0].review_objection).toBeUndefined();
    const events = setAsides(id);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain(MENU_NAME);
    expect(events[0].detail).toContain(RULE7);
  });

  it("(2) marked untestable: the scenario is kept, not removed, one event", async () => {
    const id = await start([noQuestions, proposal(menuScenario), fail(MENU_NAME, "needs a browser", true)]);
    const shown = await waiting(id);
    expect(shown.state).toBe("waiting_for_you");
    expect(shown.removed_checks ?? []).toEqual([]);
    expect(shown.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual([MENU_NAME]);
    expect(shown.proposals[0].review_objection).toBeUndefined();
    expect(setAsides(id)).toHaveLength(1);
  });

  it("(3) a reason citing another rule still fails the review; so does one citing (7) and (3)", async () => {
    for (const reason of ["(3) the steps are in the wrong order", `${RULE7} and (3) is also broken`]) {
      const id = await start([noQuestions, proposal(menuScenario), fail(MENU_NAME, reason), proposal(menuScenario), pass]);
      const shown = await waiting(id);
      expect(shown.state).toBe("waiting_for_you");
      expect(requests.filter(isReview)).toHaveLength(2); // sent back to the proposer, then passed
      expect(setAsides(id)).toHaveLength(0);
    }
  });

  it("(4) a rule (7) reason against a scenario with a library step, or with no interaction step, is not set aside", async () => {
    const lib = await start([noQuestions, proposal(libraryScenario), fail(libraryScenario.name, RULE7), proposal(libraryScenario), pass]);
    await waiting(lib);
    expect(requests.filter(isReview)).toHaveLength(2);
    expect(setAsides(lib)).toHaveLength(0);
    const look = await start([noQuestions, proposal(lookScenario), fail(lookScenario.name, RULE7), proposal(lookScenario), pass]);
    await waiting(look);
    expect(requests.filter(isReview)).toHaveLength(2);
    expect(setAsides(look)).toHaveLength(0);
  });

  it("(4) an untestable reason against a library scenario still removes it (FR139)", async () => {
    const id = await start([noQuestions, proposal(libraryScenario, menuScenario), fail(libraryScenario.name, "needs a browser", true)]);
    const shown = await waiting(id);
    expect(shown.removed_checks.map((r: any) => r.scenario)).toEqual([libraryScenario.name]);
    expect(setAsides(id)).toHaveLength(0);
  });
});
