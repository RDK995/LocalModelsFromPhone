import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** M63zzzzzzi T2 (FR246 (2), AC245): a menu scenario that removes the one item it typed and still expects it is sent back by code, with no review model call. */

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "scenario-review-removed-item-"));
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
const NAME = "Removing an item from the list";
const open = pick("I open the page {string}", "src/index.html");
const addFirst = [pick("I type {string} into {string}", "First Item", "input"), pick("I click the button with the text {string}", "Add")];
const base_ = { name: NAME, label: "new", given: [pick("the project folder has a package.json")] };
const contradictory = {
  ...base_,
  when: [open, ...addFirst, pick("I click the button with the text {string}", "Delete")],
  then: [
    pick("the page has an element {string} with the text {string}", "button", "Delete"),
    pick("the page has an element {string} with the text {string}", "li", "First Item"),
    pick("the page has an element {string} with the text {string}", "div", "First Item"),
  ],
};
const fixed = {
  ...base_,
  when: [open, ...addFirst, pick("I click the button with the text {string}", "Delete")],
  then: [pick("the page contains the text {string}", "No items yet")],
};
const proposal = (...scenarios: unknown[]) => JSON.stringify({ feature: "Page", scenarios });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const KIND = "scenario_removed_item_still_expected";
const isReview = (r: any) => r.format?.properties?.verdict !== undefined;

async function start(script: string[]): Promise<string> {
  replies.length = 0;
  requests.length = 0;
  replies.push(...script);
  const res = await post("/v1/jobs", { project: "demo", request: "add a list page" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const waiting = (id: string) => waitFor(`/v1/jobs/${id}`, (j) => j.state === "waiting_for_you" || j.state === "stuck", "waiting_for_you or stuck");

describe("M63zzzzzzi FR246 (2): a scenario that removes an item and still expects it is sent back by code", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("the first proposal is sent back with the reason and no review call; the fixed second proposal is reviewed and passes", async () => {
    const id = await start([noQuestions, proposal(contradictory), proposal(fixed), pass]);
    const shown = await waiting(id);
    expect(shown.state).toBe("waiting_for_you");
    // the only review request is for the second (fixed) proposal
    const reviews = requests.filter(isReview);
    expect(reviews).toHaveLength(1);
    expect(JSON.stringify(reviews[0])).toContain("No items yet");
    expect(JSON.stringify(reviews[0])).not.toContain("Delete\\\"\\n  Then the page has an element");
    // the rewrite request carried the reason
    const proposerRequests = requests.filter((r) => !isReview(r));
    const rewriteRequest = JSON.stringify(proposerRequests[proposerRequests.length - 1]);
    expect(rewriteRequest).toContain("asserts the removed item is still present");
    expect(rewriteRequest).toContain(NAME);
    // the event is recorded
    const events = onDisk(id).events.filter((e: any) => e.kind === KIND);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain(NAME);
    expect(events[0].detail).toContain(`the page has an element "button" with the text "Delete"`);
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].proposal.scenarios[0].then.map((s: any) => s.phrase)).toEqual(["the page contains the text {string}"]);
    expect(shown.proposals[0].review_objection).toBeUndefined();
  });

  it("a scenario that does not contradict itself goes to the review model as before", async () => {
    const id = await start([noQuestions, proposal(fixed), pass]);
    await waiting(id);
    expect(requests.filter(isReview)).toHaveLength(1);
    expect(onDisk(id).events.filter((e: any) => e.kind === KIND)).toHaveLength(0);
  });
});
