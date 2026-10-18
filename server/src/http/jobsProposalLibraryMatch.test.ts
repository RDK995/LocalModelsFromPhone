import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NEW_STEP_MATCHES_LIBRARY } from "../jobs/scenarios";

// M51zj: a proposal step marked new whose words match a library step is sent back, naming the step and the library step; the retry carries the reason.
const base = mkdtempSync(join(tmpdir(), "jobs-prop-libmatch-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 10000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
async function run(project: string, ...scripted: string[]): Promise<any> {
  requests.length = 0;
  replies.length = 0;
  replies.push(noQuestions, ...scripted);
  const res = await post("/v1/jobs", { project, request: "greet people" });
  return (await res.json()) as any;
}
const proposal = (given: unknown[], when: unknown[], then: unknown[]) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given, when, then }] });
const NEW_THEN = 'the greeting is "Hello, Ann!"';

for (const [language, pattern] of [
  ["typescript", "the greeting is {string}"],
  ["python", 'the greeting is "{expected}"'],
] as const) {
  describe(`new step matching a library step (${language} kit)`, () => {
    it("setup: a ready project", async () => {
      if (language === "typescript") writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
      await createProject(configFile, { name: language, language });
    }, 240000);

    it("M51zj-AC1: a library Then marked new is sent back naming the step and the library step; the retry request carries the reason", async () => {
      const bad = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: NEW_THEN }]);
      const good = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, Ann!"' }]);
      const job = await run(language, bad, good);
      const shown = await waitFor(job.id, "waiting_for_you");
      const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
      expect(rejected.detail).toContain(`the new step "${NEW_THEN}"`);
      expect(rejected.detail).toContain(`matches the library step "${pattern}"`);
      expect(rejected.detail).toContain(NEW_STEP_MATCHES_LIBRARY);
      expect(proposalRequests()).toHaveLength(2);
      const retryText = proposalRequests()[1].messages.map((m: any) => m.content).join("\n");
      expect(retryText).toContain(`the new step "${NEW_THEN}"`);
      expect(retryText).toContain(NEW_STEP_MATCHES_LIBRARY);
      expect(shown.proposals).toHaveLength(1);
    });

    it("M51zj-AC2: new steps that match no library step pass on the first reply", async () => {
      const job = await run(language, proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, Ann!"' }]));
      const shown = await waitFor(job.id, "waiting_for_you");
      expect(shown.events.find((e: any) => e.kind === "proposal_rejected")).toBeUndefined();
      expect(proposalRequests()).toHaveLength(1);
      expect(shown.proposals).toHaveLength(1);
    });

    it("M51zj-AC2: a library step reused as phrase and args, plus another new step, passes on the first reply", async () => {
      const job = await run(language, 
        proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ phrase: pattern, args: ["Hello, Ann!"] }, { new_step: 'the farewell is "Bye, Ann!"' }])
      );
      const shown = await waitFor(job.id, "waiting_for_you");
      expect(shown.events.find((e: any) => e.kind === "proposal_rejected")).toBeUndefined();
      expect(proposalRequests()).toHaveLength(1);
      expect(shown.proposals).toHaveLength(1);
    });
  });
}
