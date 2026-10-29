import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63r-AC4 / FR117: a streamed feature-model call's thinking and answer words live in memory only. After a streamed call with
 * distinctive thinking, no file under the data directory holds that thinking, and the stored feature record has exactly the keys a
 * record has after an unstreamed call (no new field).
 */

const base = mkdtempSync(join(tmpdir(), "feature-live-disk-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const MODEL = "m";
const THINKING_A = "zq-distinctive-thinking-alpha ";
const THINKING_B = "zq-distinctive-thinking-bravo";
const QUESTION = JSON.stringify({ enough: false, questions: [{ question: "Which greeting?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });

let streamed = true;
const fakeOllama = {
  chat: () =>
    (async function* () {
      if (!streamed) {
        yield { message: { role: "assistant", content: QUESTION }, done: true };
        return;
      }
      yield { message: { role: "assistant", content: "", thinking: THINKING_A }, done: false };
      yield { message: { role: "assistant", content: QUESTION.slice(0, 30), thinking: THINKING_B }, done: false };
      yield { message: { role: "assistant", content: QUESTION.slice(30) }, done: true };
    })(),
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: [{ name: MODEL }] }),
  load: async () => {},
  unload: async () => {},
  show: async () => ({ capabilities: ["completion", "tools"] }),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const dataDir = join(base, "data");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama: fakeOllama,
  researchModel: MODEL,
  port: 0,
  projects: { configFile },
  jobs: { jobsDir: join(dataDir, "jobs"), worktreesDir: join(dataDir, "wt"), featuresDir: join(dataDir, "features"), featureQuestions: true },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

const allFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? allFiles(path) : [path];
  });

async function runCall(): Promise<{ id: string; record: any }> {
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(res.status).toBe(201);
  const id = ((await res.json()) as any).id as string;
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    if (f.state === "waiting_for_you") break;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}`);
    await Bun.sleep(20);
  }
  await Bun.sleep(100);
  const file = allFiles(join(dataDir, "features")).find((p) => p.includes(id));
  expect(file).toBeDefined();
  const record = JSON.parse(readFileSync(file!, "utf-8"));
  expect((await post(`/v1/features/${id}/stop`, {})).status).toBe(200);
  return { id, record };
}

describe("feature live words never reach disk (M63r-AC4, FR117)", () => {
  it("setup: a ready project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63r-AC4: after a streamed call with distinctive thinking, no file under the data directory holds the thinking, and the record has the keys an unstreamed call's has", async () => {
    streamed = false;
    const plain = await runCall();
    streamed = true;
    const withThinking = await runCall();
    // the live route does have the words' place in memory, but nothing was written for them
    const files = allFiles(dataDir);
    expect(files.length).toBeGreaterThan(1);
    for (const file of files) {
      const text = readFileSync(file, "utf-8");
      expect(text.includes("zq-distinctive-thinking")).toBe(false);
    }
    expect(Object.keys(withThinking.record).sort()).toEqual(Object.keys(plain.record).sort());
    // the stored question is the model's answer, as for the unstreamed call
    expect(withThinking.record.questions).toEqual(plain.record.questions);
    expect(withThinking.record.questions[0].question).toBe("Which greeting?");
    // the in-flight words did pass through memory: the route's waiting view after the call carries none
    const after = (await (await get(`/v1/features/${withThinking.id}/live`)).json()) as any;
    expect(after.thinking).toBe("");
  }, 60000);
});
