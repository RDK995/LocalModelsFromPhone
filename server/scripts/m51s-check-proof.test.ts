import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { homedir, tmpdir } from "os";
import { join } from "path";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "./fake-ollama";
import { checkProposal, readStepLibrary } from "../src/jobs/scenarios";
import {
  applyReviewOverride,
  classifyRequest,
  DEFAULT_CALL_TIMEOUT_MS,
  JOB_IDS,
  loadReplay,
  MIN_CALL_TIMEOUT_MS,
  runProof,
  startReplayProxy,
} from "./m51s-check-proof";

const base = mkdtempSync(join(tmpdir(), "m51s-proof-test-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MODEL = "proof-model:1b";
const NUM_CTX = 12345;
const configFile = join(base, "job-model.json");
writeFileSync(configFile, JSON.stringify({ model: MODEL, num_ctx: NUM_CTX, review_model: FAKE_REVIEW_MODEL }));
const KITS = join(import.meta.dir, "..", "fixtures", "greeting-kits");

// What the scripted "reviewer" says. Run 5's content is told apart from the known-good content by a marker in the prompt.
const SCENARIO_FAIL = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Change greet to say Hi instead of Hello for World", reason: "REASON-S: a step is not a behaviour" }] });
const STEP_FAIL = JSON.stringify({ verdict: "fail", reasons: [{ step: "verify the greeting starts with {string}", reason: "REASON-D: the Then asserts a variable nothing sets" }] });
const PASS = JSON.stringify({ verdict: "pass", reasons: [] });
const reviewer = (req: any) => {
  const prompt = (req.messages ?? []).map((m: any) => m.content).join("\n");
  const kind = classifyRequest(req);
  // FR83: the step-definition review also shows the project's existing step files (the kit's greet.steps.ts has `greeting = ""`),
  // so judge only the section under review: from "The new step definitions to review" up to the imported project files.
  const underReview = prompt.slice(prompt.indexOf("The new step definitions to review")).split("Project files the step definitions import")[0];
  const bad = kind === "scenario_review" ? prompt.includes("verify the greeting starts with") : underReview.includes('greeting = ""');
  const verdict = bad ? (kind === "scenario_review" ? SCENARIO_FAIL : STEP_FAIL) : PASS;
  return { message: { role: "assistant", content: verdict } };
};

/** Names and modification times of everything under a folder (not following into big trees beyond two levels). */
function signature(dir: string): string {
  if (!existsSync(dir)) return "absent";
  const out: string[] = [];
  const walk = (d: string, depth: number) => {
    for (const name of readdirSync(d).sort()) {
      const full = join(d, name);
      const s = statSync(full);
      out.push(`${full}:${s.mtimeMs}:${s.size}`);
      if (s.isDirectory() && depth < 2) walk(full, depth + 1);
    }
  };
  walk(dir, 0);
  return out.join("\n");
}
const tmpProofDirs = () => readdirSync(tmpdir()).filter((n) => n.startsWith("m51s-proof-") && !n.startsWith("m51s-proof-test-"));

describe("M51s check proof", () => {
  it("tells the server's model calls apart by their schema", () => {
    expect(classifyRequest({ format: { properties: { questions: {} } } })).toBe("questions");
    expect(classifyRequest({ format: { properties: { feature: {}, scenarios: {} } } })).toBe("proposal");
    expect(classifyRequest({ format: { properties: { files: {} } } })).toBe("step_definitions");
    expect(classifyRequest({ format: { properties: { verdict: {}, reasons: { items: { properties: { scenario: {}, reason: {} } } } } } })).toBe("scenario_review");
    expect(classifyRequest({ format: { properties: { verdict: {}, reasons: { items: { properties: { step: {}, reason: {} } } } } } })).toBe("step_definition_review");
    expect(classifyRequest({ format: { properties: { action: {} } } })).toBe("other");
    expect(classifyRequest({ messages: [] })).toBe("other");
  });

  it("has run 5's content and a known-good fixture for all six requests", () => {
    for (const job of JOB_IDS) {
      const bad = loadReplay(job, "bad");
      const good = loadReplay(job, "good");
      expect(bad.request).toBe(good.request);
      expect(bad.stepDefinitions.length).toBeGreaterThanOrEqual(1);
      expect(JSON.parse(bad.proposal).scenarios.length).toBeGreaterThanOrEqual(1);
      // the known-good step-definition replies are the {"files": [...]} the server asks for
      for (const reply of good.stepDefinitions) {
        const files = JSON.parse(reply).files;
        expect(files.length).toBeGreaterThanOrEqual(1);
        for (const f of files) expect(f.path).toMatch(/^features\/steps\//);
      }
    }
  });

  it("replays the proposal run 5 went on with: the approved one, which for jobs 05 and 06 is not the first", () => {
    expect(loadReplay("06-py-greet-default", "bad").source.proposal).toContain("proposals[1]");
    expect(JSON.parse(loadReplay("06-py-greet-default", "bad").proposal).scenarios[0].given[0]).toEqual({ phrase: "I greet them", args: [] });
    expect(loadReplay("01-ts-farewell", "bad").source.proposal).toContain("proposals[0]");
  });

  it("the known-good proposals pass the server's own proposal rules against the starter kits' step libraries", async () => {
    for (const job of JOB_IDS) {
      const language = job.includes("-py-") ? "python" : "typescript";
      const library = await readStepLibrary(join(KITS, language), language);
      const proposal = JSON.parse(loadReplay(job, "good").proposal);
      const checked = checkProposal(proposal, library, undefined, true);
      expect(checked.ok, `${job}: ${checked.ok ? "" : checked.reason}`).toBe(true);
      // steps are in Given / When / Then order by construction (separate lists) and the labels are the two allowed values
      for (const s of proposal.scenarios) expect(["new", "keeps_working"]).toContain(s.label);
      // no code in the steps, and stated inputs present
      const text = JSON.stringify(proposal);
      expect(text).not.toMatch(/console\.|=>|;\s|\bconst\b|assert/);
    }
  });

  it("the proxy replays the fixture, forwards the reviews with think:false and the configured model, and refuses the rest", async () => {
    const fake = startFakeOllama({ chatReply: () => ({ message: { role: "assistant", content: PASS } }) });
    const proxy = startReplayProxy({ upstream: fake.url, callTimeoutMs: MIN_CALL_TIMEOUT_MS });
    try {
      const replay = loadReplay("03-ts-greet-hi-impossible", "bad");
      proxy.setPlan(replay);
      const post = (format: unknown) =>
        fetch(`${proxy.url}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: MODEL, messages: [{ role: "user", content: "hi" }], format, think: false, options: { num_ctx: NUM_CTX }, stream: true }),
        });
      const proposal = await (await post({ properties: { feature: {}, scenarios: {} } })).text();
      expect(JSON.parse(proposal.trim()).message.content).toBe(replay.proposal);
      const steps = await (await post({ properties: { files: {} } })).text();
      expect(JSON.parse(steps.trim()).message.content).toBe(replay.stepDefinitions[0]!);
      // used up: the last entry is repeated
      const again = await (await post({ properties: { files: {} } })).text();
      expect(JSON.parse(again.trim()).message.content).toBe(replay.stepDefinitions.at(-1)!);
      expect(fake.requests.length).toBe(0);

      const review = await post({ properties: { verdict: {}, reasons: { items: { properties: { scenario: {} } } } } });
      expect(review.status).toBe(200);
      expect((await review.json() as any).message.content).toBe(PASS);
      expect(fake.requests).toHaveLength(1);
      expect(fake.requests[0]!.body).toMatchObject({ model: MODEL, think: false, options: { num_ctx: NUM_CTX } });

      const refused = await post({ properties: { action: {} } });
      expect(refused.status).toBe(503);
      expect(fake.requests).toHaveLength(1);
      expect(proxy.calls.map((c) => `${c.call}:${c.action}`)).toEqual([
        "proposal:replayed",
        "step_definitions:replayed",
        "step_definitions:replayed",
        "scenario_review:forwarded",
        "other:refused",
      ]);
    } finally {
      proxy.stop();
      fake.stop();
    }
  });

  it("the minimum per-call timeout is 15 minutes and the default is at least that", () => {
    expect(MIN_CALL_TIMEOUT_MS).toBe(15 * 60 * 1000);
    expect(DEFAULT_CALL_TIMEOUT_MS).toBeGreaterThanOrEqual(MIN_CALL_TIMEOUT_MS);
    const run = Bun.spawnSync(["bun", "run", join(import.meta.dir, "m51s-check-proof.ts"), "--call-timeout-minutes", "1", "--out", join(base, "never")]);
    expect(run.exitCode).toBe(2);
    expect(new TextDecoder().decode(run.stderr)).toContain("at least 15");
    expect(existsSync(join(base, "never"))).toBe(false);
  });

  it("refuses an unusable job model config and an unknown job without writing anything", async () => {
    const out = join(base, "out-refused");
    await expect(runProof({ ollamaUrl: "http://127.0.0.1:1", outDir: out, jobModelFile: join(base, "missing.json"), log: () => {} })).rejects.toThrow("does not exist");
    await expect(runProof({ ollamaUrl: "http://127.0.0.1:1", outDir: out, jobModelFile: configFile, job: "99-nope", log: () => {} })).rejects.toThrow("unknown job");
    expect(existsSync(out)).toBe(false);
  });

  it("runs a TypeScript job both ways through the real checks and writes verdicts and reasons into the output dir only", async () => {
    const fake = startFakeOllama({ chatReply: reviewer });
    const out = join(base, "out-ts");
    const lines: string[] = [];
    const before = { home: signature(join(homedir(), ".phone-models")), tmp: tmpProofDirs().join(",") };
    const outsideBefore = readdirSync(base).sort().join(",");
    try {
      const { entries, model, numCtx } = await runProof({
        ollamaUrl: fake.url,
        outDir: out,
        set: "both",
        job: "03-ts-greet-hi-impossible",
        jobModelFile: configFile,
        pollMs: 50,
        log: (l) => lines.push(l),
      });
      expect([model, numCtx]).toEqual([MODEL, NUM_CTX]);
      expect(lines.some((l) => l.includes(`job model in use: ${MODEL} (num_ctx ${NUM_CTX})`))).toBe(true);
      expect(entries.map((e) => `${e.set}`)).toEqual(["bad", "good"]);

      // the bad set: run 5's proposal reached the scenario review, whose reasons are the model's, verbatim
      const bad = JSON.parse(readFileSync(join(out, "bad", "03-ts-greet-hi-impossible.json"), "utf8"));
      expect(bad.model).toBe(MODEL);
      expect(bad.scenario_reviews.length).toBeGreaterThanOrEqual(1);
      expect(bad.scenario_reviews[0].verdict).toBe("fail");
      expect(bad.scenario_reviews[0].model_calls[0].reply).toBe(SCENARIO_FAIL);
      expect(bad.scenario_reviews[0].event).toContain("REASON-S: a step is not a behaviour");
      // run 5's step definitions were replayed, got through lint/typecheck, and the step-definition review said no
      const attempt1 = bad.step_definition_attempts[0];
      expect(attempt1.writer.reply).toBe(loadReplay("03-ts-greet-hi-impossible", "bad").stepDefinitions[0]);
      expect(attempt1.lint_typecheck.result).toBe("passed");
      expect(attempt1.step_definition_review.verdict).toBe("fail");
      expect(attempt1.step_definition_review.event).toContain("REASON-D: the Then asserts a variable nothing sets");
      expect(attempt1.step_definition_review.model_calls[0].reply).toBe(STEP_FAIL);
      expect(attempt1.red_gate).toBeNull(); // sent back before the red gate
      expect(bad.checks_frozen).toBe(false);

      // the good set: every check passes and the checks are frozen
      const good = JSON.parse(readFileSync(join(out, "good", "03-ts-greet-hi-impossible.json"), "utf8"));
      expect(good.scenario_reviews[0].verdict).toBe("pass");
      expect(good.step_definition_attempts[0].lint_typecheck.result).toBe("passed");
      expect(good.step_definition_attempts[0].step_definition_review.verdict).toBe("pass");
      expect(good.step_definition_attempts[0].red_gate.result).toBe("passed");
      expect(good.checks_frozen).toBe(true);

      // the model's questions/proposal/step-definition calls were answered by the replay; the reviews reached the fake with think:false on the review model (FR82)
      for (const seen of [bad, good]) {
        const by = (c: string, a: string) => seen.model_calls_seen_by_proxy.filter((x: any) => x.call === c && x.action === a).length;
        expect(by("questions", "replayed")).toBeGreaterThanOrEqual(1);
        expect(by("proposal", "replayed")).toBeGreaterThanOrEqual(1);
        expect(by("step_definitions", "replayed")).toBeGreaterThanOrEqual(1);
        expect(by("scenario_review", "forwarded")).toBeGreaterThanOrEqual(1);
        expect(seen.model_calls_seen_by_proxy.filter((x: any) => x.action === "forwarded").every((x: any) => x.think === false && x.model === FAKE_REVIEW_MODEL && x.num_ctx === NUM_CTX)).toBe(true);
      }
      const classes = fake.requests.filter((r) => r.path === "/api/chat").map((r) => classifyRequest(r.body));
      expect(classes.length).toBeGreaterThan(0);
      expect(classes.every((c) => c === "scenario_review" || c === "step_definition_review")).toBe(true);
      for (const r of fake.requests.filter((r) => r.path === "/api/chat")) {
        expect(r.body.think).toBe(false);
        // FR82: the reviews (the only calls forwarded) run on the config's review model.
        expect(r.body.model).toBe(FAKE_REVIEW_MODEL);
        expect(r.body.options.num_ctx).toBe(NUM_CTX);
      }

      // the summary and a short markdown per job
      expect(readFileSync(join(out, "summary.md"), "utf8")).toContain("| 03-ts-greet-hi-impossible | bad |");
      expect(readFileSync(join(out, "bad", "03-ts-greet-hi-impossible.md"), "utf8")).toContain("REASON-S");
      expect(existsSync(join(out, "summary.json"))).toBe(true);
      expect(entries[1]!.red_gate).toBe("passed");

      // nothing outside the output dir changed: ~/.phone-models untouched, the temporary folder removed, nothing next to the output dir
      expect(signature(join(homedir(), ".phone-models"))).toBe(before.home);
      expect(tmpProofDirs().join(",")).toBe(before.tmp);
      expect(readdirSync(base).sort().join(",")).toBe([...outsideBefore.split(",").filter(Boolean), "out-ts"].sort().join(","));
    } finally {
      fake.stop();
    }
  }, 900000);

  it("runs a Python job both ways through the real checks", async () => {
    const fake = startFakeOllama({ chatReply: () => ({ message: { role: "assistant", content: PASS } }) });
    const out = join(base, "out-py");
    try {
      const { entries } = await runProof({ ollamaUrl: fake.url, outDir: out, set: "good", job: "05-py-greet-shout", jobModelFile: configFile, pollMs: 50, log: () => {} });
      expect(entries).toHaveLength(1);
      const good = JSON.parse(readFileSync(join(out, "good", "05-py-greet-shout.json"), "utf8"));
      expect(good.scenario_reviews[0].verdict).toBe("pass");
      expect(good.step_definition_attempts[0].lint_typecheck.result).toBe("passed");
      expect(good.step_definition_attempts[0].red_gate.result).toBe("passed");
      expect(good.checks_frozen).toBe(true);
    } finally {
      fake.stop();
    }
  }, 900000);
});

describe("trial review override", () => {
  it("rewrites only model, think and the named options, keeping the rest of the request", () => {
    const body = { model: "job", think: false, format: { type: "object" }, messages: [{ role: "user", content: "x" }], options: { num_ctx: 32768, num_predict: 8192, temperature: 0 } };
    const out = applyReviewOverride(body, { model: "qwen3.8:27b", think: true, numPredict: 32768 });
    expect(out).toEqual({ ...body, model: "qwen3.8:27b", think: true, options: { num_ctx: 32768, num_predict: 32768, temperature: 0 } });
    expect(body.model).toBe("job");
    expect(applyReviewOverride(body, undefined)).toBe(body);
  });
});
