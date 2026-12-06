import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { addToStepLibrary } from "../jobs/stepLibrary";
import { REVIEW_NUM_PREDICT, REVIEW_REASK_REMINDER, REVIEW_REASK_SEEDS, REVIEW_SAMPLING } from "../jobs/jobs";

/** M51p / FR78 (A): every scenario proposal is reviewed by a fresh-context job-model call before the owner sees it. */

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "jobs-review-"));
dirs.push(base);

const replies: string[] = [];
const requests: any[] = [];
/** Replies in this set end with done_reason "length", as Ollama reports a reply that hit its output limit. */
const cutOffReplies = new Set<string>();
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, ...(cutOffReplies.has(content) ? { done_reason: "length" } : { done_reason: "stop" }) };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
// scenarioReview is not set: the default (on) is what production runs.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir, worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 5000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const askQ = JSON.stringify({
  questions: [{ text: "Which greeting?", options: [{ label: "Hello", suggested: true }, { label: "Hi", suggested: false }] }],
});
const proposal = (feature: string, label: "new" | "keeps_working" = "new") =>
  JSON.stringify({
    feature,
    scenarios: [
      {
        name: `Greet Ann in ${feature}`,
        label,
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: "a log line is written" }],
      },
      {
        name: `Old greeting in ${feature}`,
        label: "keeps_working",
        given: [{ phrase: "the name {string}", args: ["Bo"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ phrase: "the greeting is {string}", args: ["Hello, Bo!"] }],
      },
    ],
  });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
/** A complete, valid pass written out differently, so a test can mark just this reply as stopped at the length limit. */
const cutPass = JSON.stringify({ verdict: "pass", reasons: [] }, null, 1);
const failing = (reason: string, scenario = "Greet Ann") => JSON.stringify({ verdict: "fail", reasons: [{ scenario, reason }] });

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const isProposal = (r: any) => r.format?.properties?.scenarios !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const PROPOSER_PROMPT = "You propose 1 to 3 behaviour scenarios";

async function start(script: string[], request = "greet people by name"): Promise<string> {
  replies.length = 0;
  requests.length = 0;
  replies.push(...script);
  const res = await post("/v1/jobs", { project: "demo", request });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const steps = (job: any) => job.model_calls.map((c: any) => `${c.step}:${c.outcome}`);

describe("M51p scenario review", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51p-AC1: a passing review lets the owner see the proposal; the review call is fresh and carries request, answers, labelled proposal and library", async () => {
    // A library phrase the proposal never uses, so finding it in the review request proves the library itself was sent.
    const LIBRARY_ONLY = "the farewell banner is shown";
    const serverLibrary = join(jobsDir, "step-library", "demo.json");
    addToStepLibrary(jobsDir, "demo", [{ phrase: LIBRARY_ONLY, job: "earlier-job", at: new Date().toISOString(), frozen: true, files: [] }]);
    try {
      await reviewCarriesEverything(LIBRARY_ONLY);
    } finally {
      rmSync(serverLibrary, { force: true });
    }
  });

  async function reviewCarriesEverything(libraryOnly: string): Promise<void> {
    const id = await start([askQ, proposal("Greeting"), pass]);
    await waitFor(id, "waiting_for_you");
    expect((await post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 1 }] })).status).toBe(200);
    const shown = await waitFor(id, "waiting_for_you");
    // the answers route re-asks nothing; the proposal and its review were the next two replies
    expect(shown.waiting_for).toBe("approval");
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].review_objection).toBeUndefined();
    expect(steps(shown)).toEqual(["questions:ok", "proposal:ok", "scenario_review:ok"]);
    const reviews = requests.filter(isReview);
    expect(reviews).toHaveLength(1);
    const text = textOf(reviews[0]);
    expect(text).toContain("greet people by name");
    expect(text).toContain("Which greeting?");
    expect(text).toContain("Hi");
    expect(text).toContain("Greet Ann in Greeting");
    expect(text).toContain("Old greeting in Greeting");
    expect(text).toMatch(/\(new\)/);
    expect(text).toMatch(/\(keeps working\)/);
    expect(text).toContain("I greet them");
    expect(text).toContain("a log line is written");
    // the project's step library: the kit's own step-file phrases and the server-held library, including a phrase the proposal does not use
    expect(proposal("Greeting")).not.toContain(libraryOnly);
    expect(text).toContain("The project's existing step library:");
    expect(text).toContain(`- "${libraryOnly}"`);
    expect(text).toContain('- "the name {string}"');
    // none of the proposer's conversation
    expect(text).not.toContain(PROPOSER_PROMPT);
    expect(reviews[0].messages.some((m: any) => m.role === "assistant")).toBe(false);
    expect(text).not.toContain('"scenarios"');
    expect(reviews[0].think).toBe(false);
    expect(reviews[0].options.num_ctx).toBe(32768);
    // M51t-AC1: the reviewer is told a new step is expected, and every fail ground is still listed
    const system = reviews[0].messages.find((m: any) => m.role === "system").content;
    expect(system).toContain("a new step is never a reason to fail on its own");
    expect(system).toContain("do not match the owner's request");
    expect(system).toContain("correct code could not pass");
    expect(system).toContain("code or implementation detail");
    expect(system).toContain("Given, When, Then order");
    expect(system).toContain("tests the test tooling");
    expect(system).toContain('"new"');
    expect(system).toContain("keeps_working");
    // M51v-AC1: worked examples, each marked as a pass, of proposals whose steps are not yet in the library; the fail grounds stay
    expect(system.match(/expected verdict: pass/g)?.length).toBe(3);
    expect(system).toContain("I say farewell to them");
    expect(system).toContain("the farewell is \"Goodbye, Ken!\"");
    expect(system).toContain("the new greeting is \"Hi, World!\"");
    expect(system).toContain("no name has been given");
    expect(system).toContain("I greet without a name");
    expect(system).toContain("(1) the scenarios do not match");
    expect(system).toContain("(6) a label is wrong");
    // M51t-AC3: the review is sampled with temperature 0 and a fixed seed; the other job calls carry neither
    expect(reviews[0].options.temperature).toBe(0);
    expect(reviews[0].options.seed).toBe(78);
    expect(reviews[0].options).toEqual({ num_ctx: 32768, num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING });
    for (const r of requests.filter((x) => !isReview(x))) {
      expect(r.options.temperature).toBeUndefined();
      expect(r.options.seed).toBeUndefined();
      expect(r.options.num_ctx).toBe(32768);
    }
    // the review comes after the proposal request and before anything else
    expect(requests.map((r) => (isReview(r) ? "review" : isProposal(r) ? "proposal" : "other")).slice(-2)).toEqual(["proposal", "review"]);
  }

  it("M51p-AC1: a failed review sends the proposal back to the proposer with the reasons; the owner sees the rewrite", async () => {
    const id = await start([noQuestions, proposal("First"), failing("The When never passes the name the Then needs."), proposal("Second"), pass]);
    const shown = await waitFor(id, "waiting_for_you");
    expect(steps(shown)).toEqual(["questions:ok", "proposal:ok", "scenario_review:ok", "proposal:ok", "scenario_review:ok"]);
    const proposalRequests = requests.filter(isProposal);
    expect(proposalRequests).toHaveLength(2);
    const second = textOf(proposalRequests[1]);
    expect(second).toContain("The When never passes the name the Then needs.");
    expect(second).toContain("Greet Ann");
    expect(second).toContain("Greet Ann in First");
    expect(textOf(proposalRequests[0])).not.toContain("The When never passes");
    // the owner sees only the rewrite
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].feature).toContain("Feature: Second");
    expect(shown.proposals[0].decision).toBeNull();
    expect(shown.proposals[0].review_objection).toBeUndefined();
    const second2 = requests.filter(isReview)[1];
    expect(textOf(second2)).toContain("Greet Ann in Second");
    expect(textOf(second2)).not.toContain("Greet Ann in First");
    expect(textOf(second2)).not.toContain("The When never passes");
    expect(shown.events.filter((e: any) => e.kind === "scenario_review").map((e: any) => e.detail.split("\n")[0])).toEqual(["review 1: failed", "review 2: passed"]);
  });

  it("M51p-AC1: a proposal made after an owner rejection is reviewed again", async () => {
    const id = await start([noQuestions, proposal("One"), pass]);
    await waitFor(id, "waiting_for_you");
    replies.length = 0;
    requests.length = 0;
    replies.push(proposal("Two"), pass);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "use a friendlier greeting" })).status).toBe(200);
    const shown = await waitFor(id, "waiting_for_you");
    expect(shown.proposals).toHaveLength(2);
    const reviews = requests.filter(isReview);
    expect(reviews).toHaveLength(1);
    expect(textOf(reviews[0])).toContain("Greet Ann in Two");
    expect(textOf(reviews[0])).not.toContain(PROPOSER_PROMPT);
    expect(steps(shown).slice(-2)).toEqual(["proposal:ok", "scenario_review:ok"]);
  });

  it("M51p-AC2: after 3 failed rewrites the owner sees the last proposal with the objection and can approve; rewrites are not rejections", async () => {
    const id = await start([
      noQuestions,
      proposal("V1"), failing("objection one"),
      proposal("V2"), failing("objection two"),
      proposal("V3"), failing("objection three"),
      proposal("V4"), failing("the last objection", "Old greeting"),
    ]);
    const shown = await waitFor(id, "waiting_for_you");
    expect(shown.waiting_for).toBe("approval");
    expect(requests.filter(isReview)).toHaveLength(4);
    expect(requests.filter(isProposal)).toHaveLength(4);
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].feature).toContain("Feature: V4");
    expect(shown.proposals[0].review_objection).toEqual({ reasons: [{ scenario: "Old greeting", reason: "the last objection" }] });
    expect(onDisk(id).proposals[0].review_objection.reasons[0].reason).toBe("the last objection");
    const res = await post(`/v1/jobs/${id}/approve`);
    expect(res.status).toBe(200);
    const done = (await res.json()) as any;
    expect(done.state).toBe("running");
    expect(done.proposals[0].decision.kind).toBe("approved");
    for (const deadline = Date.now() + 120000; !onDisk(id).worktree && Date.now() < deadline; ) await Bun.sleep(20);
  });

  it("M51p-AC2: the owner can reject the objected proposal as usual and the rewrites do not count toward the 3 rejections", async () => {
    const id = await start([
      noQuestions,
      proposal("V1"), failing("a"),
      proposal("V2"), failing("b"),
      proposal("V3"), failing("c"),
      proposal("V4"), failing("d"),
    ]);
    await waitFor(id, "waiting_for_you");
    replies.length = 0;
    requests.length = 0;
    replies.push(proposal("V5"), pass);
    const res = await post(`/v1/jobs/${id}/reject`, { note: "not this one" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).not.toBe("not_agreed");
    const shown = await waitFor(id, "waiting_for_you");
    expect(shown.proposals.map((p: any) => p.decision?.kind ?? null)).toEqual(["rejected", null]);
    expect(shown.proposals[1].feature).toContain("Feature: V5");
    expect(shown.proposals[1].review_objection).toBeUndefined();
    expect(requests.filter(isReview)).toHaveLength(1);
  });

  it("M51p-AC3: an empty verdict, then an invalid one, then a valid pass: three review calls, and the proposal is shown", async () => {
    const lines: any[] = [];
    const realLog = console.log;
    console.log = (...args: unknown[]) => {
      try {
        lines.push(JSON.parse(String(args[0])));
      } catch {
        // not a FR41 line
      }
    };
    let shown: any;
    try {
      const id = await start([noQuestions, proposal("Greeting"), "", JSON.stringify({ verdict: "maybe" }), pass]);
      shown = await waitFor(id, "waiting_for_you");
    } finally {
      console.log = realLog;
    }
    expect(requests.filter(isReview)).toHaveLength(3);
    // FR78 amended 2026-10-21: a re-ask carries the reply-only reminder and a different seed; the first call is unchanged
    expect(textOf(requests.filter(isReview)[2])).toBe(`${textOf(requests.filter(isReview)[0])}\n${REVIEW_REASK_REMINDER}`);
    for (const r of requests.filter(isReview)) expect(r.options.temperature).toBe(0);
    expect(requests.filter(isReview).map((r) => r.options.seed)).toEqual([78, ...REVIEW_REASK_SEEDS]);
    expect(steps(shown)).toEqual(["questions:ok", "proposal:ok", "scenario_review:invalid", "scenario_review:invalid", "scenario_review:ok"]);
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].review_objection).toBeUndefined();
    const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
    for (const c of calls) {
      expect(typeof c.model).toBe("string");
      expect(typeof c.duration_ms).toBe("number");
      expect(typeof c.reply_chars).toBe("number");
      expect(typeof c.thinking_chars).toBe("number");
    }
    expect(calls[1].reply).toBe('{"verdict":"maybe"}');
    // FR41: one log line per review call
    const reviewLines = lines.filter((l) => l.event === "job_model_call" && l.step === "scenario_review");
    expect(reviewLines.map((l) => l.attempt)).toEqual([1, 2, 3]);
    for (const l of reviewLines) {
      expect(l.outcome).toBe("ok");
      for (const f of ["wall_ms", "load_duration", "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration", "thinking_chars", "think"]) expect(f in l).toBe(true);
    }
  });

  it("M51p-AC3: a fail verdict with no reasons is invalid too", async () => {
    const id = await start([noQuestions, proposal("Greeting"), JSON.stringify({ verdict: "fail", reasons: [] }), pass]);
    const shown = await waitFor(id, "waiting_for_you");
    expect(steps(shown)).toEqual(["questions:ok", "proposal:ok", "scenario_review:invalid", "scenario_review:ok"]);
  });

  it("M51p-AC3: three invalid verdicts count as a failed review and the proposer is told the reviewer gave no valid verdict", async () => {
    const id = await start([noQuestions, proposal("First"), "", "not json", "{}", proposal("Second"), pass]);
    const shown = await waitFor(id, "waiting_for_you");
    expect(requests.filter(isReview)).toHaveLength(4);
    expect(steps(shown)).toEqual([
      "questions:ok", "proposal:ok",
      "scenario_review:invalid", "scenario_review:invalid", "scenario_review:invalid",
      "proposal:ok", "scenario_review:ok",
    ]);
    const proposalRequests = requests.filter(isProposal);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("The reviewer did not return a valid verdict after 3 tries.");
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].feature).toContain("Feature: Second");
    expect(shown.events.some((e: any) => e.kind === "scenario_review" && e.detail === "review 1: no valid verdict")).toBe(true);
  });

  it("M51v-AC3: a review reply of well over 4,000 characters is read in full and kept in full in the job record", async () => {
    const long = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Greet Ann", reason: `${"The When never passes the name. ".repeat(250)}END-OF-LONG-REASON` }] });
    expect(long.length).toBeGreaterThan(8000);
    const id = await start([noQuestions, proposal("First"), long, proposal("Second"), pass]);
    const shown = await waitFor(id, "waiting_for_you");
    const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
    expect(calls.map((c: any) => c.outcome)).toEqual(["ok", "ok"]);
    expect(calls[0].reply).toBe(long);
    expect(calls[0].reply_chars).toBe(long.length);
    expect(calls[0].reply_clipped).toBe(false);
    // the whole reason reached the proposer
    expect(textOf(requests.filter(isProposal)[1])).toContain("END-OF-LONG-REASON");
    expect(onDisk(id).model_calls.find((c: any) => c.step === "scenario_review").reply).toBe(long);
  });

  it("M51v-AC3: a review reply that stops at the length limit is recorded as cut off and re-asked, even when the cut text parses as a verdict", async () => {
    cutOffReplies.add(cutPass);
    try {
      const id = await start([noQuestions, proposal("Greeting"), cutPass, pass]);
      const shown = await waitFor(id, "waiting_for_you");
      const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
      expect(calls.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
      expect(calls[0].cut_off).toBe(true);
      expect(calls[0].detail).toContain("cut off at the length limit");
      expect(calls[0].reply).toBe(cutPass);
      expect(calls[1].cut_off).toBeUndefined();
      const reviews = requests.filter(isReview);
      expect(reviews).toHaveLength(2);
      // FR78 amended 2026-10-21: the re-ask carries the reply-only reminder and a different seed
      expect(textOf(reviews[1])).toBe(`${textOf(reviews[0])}\n${REVIEW_REASK_REMINDER}`);
      expect(reviews.map((r) => r.options.seed)).toEqual([78, REVIEW_REASK_SEEDS[0]]);
      for (const r of reviews) {
        expect(r.options.temperature).toBe(0);
        expect(r.options.num_predict).toBe(REVIEW_NUM_PREDICT);
      }
    } finally {
      cutOffReplies.clear();
    }
  });

  it("M51v-AC3: two cut-off review replies count as a failed review", async () => {
    cutOffReplies.add(cutPass);
    try {
      const id = await start([noQuestions, proposal("First"), cutPass, cutPass, proposal("Second"), pass]);
      const shown = await waitFor(id, "waiting_for_you");
      const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
      // FR78 amended 2026-10-21: a cut-off reply is re-asked at most once, so two calls are made
      expect(calls.slice(0, 2).map((c: any) => `${c.outcome}:${c.cut_off}`)).toEqual(["invalid:true", "invalid:true"]);
      // exactly two calls for review 1 (no third), then the one call of review 2 (the second proposal's pass)
      expect(calls.map((c: any) => `${c.outcome}:${c.cut_off}`)).toEqual(["invalid:true", "invalid:true", "ok:undefined"]);
      expect(requests.filter(isReview)).toHaveLength(3);
      expect(shown.events.some((e: any) => e.kind === "scenario_review" && e.detail === "review 1: no valid verdict")).toBe(true);
    } finally {
      cutOffReplies.clear();
    }
  });
});
