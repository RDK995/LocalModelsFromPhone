import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzm-AC4 (AC76): replay M51zzi try 2's job 02 model exchange through the server API. The recorded step definitions make the scenario
 * "empty title treated as no title" pass before the work although the approved proposal marked it new, so the job is sent back on the
 * second red-gate run. The recorded rewrite (call 19) labels that scenario "new" again, as the reviewer demanded; the server settles
 * it as keeps_working by name, so the proposal offered next, and then approved, carries it as keeps_working. Reviews on, replies in recorded order.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-settled-replay02-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
// FR88 trap (4): the recorded TypeScript step definitions keep module-level state with no Before hook. Serve each recorded
// step-definition reply with a Before reset of those variables added (the record file itself is unchanged).
const withStateReset = (call: { step: string; reply: string }): string => {
  if (call.step !== "step_definitions") return call.reply;
  const parsed = JSON.parse(call.reply);
  for (const file of parsed.files ?? []) {
    if (!String(file.path).endsWith(".ts")) continue;
    const lets = [...(file.content as string).matchAll(/^let (\w+)(?:: [^=;]+?)?(?: = ([^;]*))?;$/gm)];
    if (lets.length === 0) continue;
    const lastEnd = lets[lets.length - 1].index! + lets[lets.length - 1][0].length;
    const resets = lets.map((m) => `  ${m[1]} = ${m[2] ?? "undefined"};`).join("\n");
    const withImport = (file.content as string).replace(/import \{ ([^}]*) \} from "@cucumber\/cucumber"/, (_all, names) => `import { Before, ${names} } from "@cucumber/cucumber"`);
    const shift = withImport.length - (file.content as string).length;
    file.content = `${withImport.slice(0, lastEnd + shift)}\n\nBefore(() => {\n${resets}\n});${withImport.slice(lastEnd + shift)}`;
  }
  return JSON.stringify(parsed);
};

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
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (job.state === "stuck") throw new Error(`job went stuck while waiting for ${what}: ${JSON.stringify(job.stuck)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitWaiting = (id: string, waitingFor: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === waitingFor && j.proposals.length === proposals, `${waitingFor} with ${proposals} proposal(s)`);

describe("M51zzm-AC4: job 02's M51zzi try 2 model exchange replayed through the server", () => {
  const project = "settled-replay-typescript";
  const NAME = "empty title treated as no title";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 480000);

  it("M51zzm-AC4: the rewrite after the first send-back, labelled new by the proposer, is offered and approved as keeps_working", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try2", "records", "02-ts-greet-title.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1-11 proposals and scenario reviews, 12/14 step definitions, 13/15 their reviews,
    // 16 a proposal the checks refused, 17 the proposal, 18 a failed scenario review, 19 the rewrite (all new), 20 its review.
    expect(calls.slice(12, 16).map((c) => c.step)).toEqual(["step_definitions", "step_definition_review", "step_definitions", "step_definition_review"]);
    const recordedRewrite = JSON.parse(calls[19].reply);
    expect(recordedRewrite.scenarios.find((s: any) => s.name === NAME).label).toBe("new");
    const sentBackProposal = JSON.parse(calls[10].reply);
    expect(sentBackProposal.scenarios.find((s: any) => s.name === NAME).label).toBe("new");
    const passReview = JSON.stringify({ verdict: "pass", reasons: [] });

    replies.length = 0;
    // Everything recorded through the first send-back and the rewrite (calls 0-19), then a passing scenario review of the rewrite.
    replies.push(...calls.slice(0, 20).map(withStateReset), passReview);
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const offered = await waitWaiting(created.id, "approval", 2);

    const sentBack = offered.events.filter((e: any) => e.kind === "checks_sent_back");
    expect(sentBack.length).toBe(1);
    expect(sentBack[0].detail).toContain(NAME);
    const labelsOf = (proposal: any) => Object.fromEntries(proposal.proposal.scenarios.map((s: any) => [s.name, s.label]));
    expect(labelsOf(offered.proposals[0])[NAME]).toBe("new");
    // The recorded rewrite said new; the stored proposal says keeps_working.
    expect(labelsOf(offered.proposals[1])[NAME]).toBe("keeps_working");
    expect(offered.proposals[1].feature).toContain("@keeps_working");

    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const approved = (await (await get(`/v1/jobs/${created.id}`)).json()) as any;
    expect(approved.approved_scenarios).not.toBeNull();
    expect(approved.approved_scenarios.feature).toContain("@keeps_working");
    expect(Object.fromEntries(approved.approved_scenarios.proposal.scenarios.map((s: any) => [s.name, s.label]))[NAME]).toBe("keeps_working");
  }, 600000);
});
