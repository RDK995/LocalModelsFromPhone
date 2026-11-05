import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "./fake-ollama";
import { classifyRequest, HOLDOUT_FIXTURES_DIR, listFixtureJobs, loadReplay, MIN_CALL_TIMEOUT_MS, runProof, startReplayProxy } from "./m51s-check-proof";
import { buildCases, DEFAULT_LABELS_FILE } from "./review-bench-build";
import { loadCases, loadVariant, prepareRequest, runBench } from "./review-bench";
import { parseReviewVerdict, stableStringify, type BenchCase } from "./review-bench-lib";

const base = mkdtempSync(join(tmpdir(), "review-bench-test-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const configFile = join(base, "job-model.json");
writeFileSync(configFile, JSON.stringify({ model: "bench-model:1b", num_ctx: 4096, review_model: FAKE_REVIEW_MODEL }));

const SCEN_FORMAT = { type: "object", properties: { verdict: {}, reasons: { items: { properties: { scenario: {}, reason: {} } } } } };
const STEP_FORMAT = { type: "object", properties: { verdict: {}, reasons: { items: { properties: { step: {}, reason: {} } } } } };
const PASS = JSON.stringify({ verdict: "pass", reasons: [] });
const promptOf = (req: any) => (req.messages ?? []).map((m: any) => m.content).join("\n");

describe("held-out fixtures", () => {
  it("names seven jobs, each with a good and a bad variant and an expected block", () => {
    const jobs = listFixtureJobs(HOLDOUT_FIXTURES_DIR);
    expect(jobs).toHaveLength(7);
    const kinds = new Set<string>();
    for (const job of jobs) {
      for (const set of ["good", "bad"] as const) {
        const r = loadReplay(job, set, join(base, "no-records"), HOLDOUT_FIXTURES_DIR);
        expect(r.request.length).toBeGreaterThan(20);
        expect(r.project).toBe(job.includes("-py-") ? "py" : "ts");
        const e = r.expected as any;
        expect(["pass", "fail"]).toContain(e.scenario_review);
        expect(["pass", "fail", "not_reached"]).toContain(e.step_definition_review);
        if (set === "good") expect([e.scenario_review, e.step_definition_review]).toEqual(["pass", "pass"]);
        else {
          expect(e.scenario_review === "fail" || e.step_definition_review === "fail").toBe(true);
          expect(e.fault.length).toBeGreaterThan(10);
          expect(e.fault_keywords.length).toBeGreaterThan(0);
          kinds.add(`${e.scenario_review}/${e.step_definition_review}`);
        }
      }
      // good and bad share the request
      expect(loadReplay(job, "bad", join(base, "no-records"), HOLDOUT_FIXTURES_DIR).request).toBe(loadReplay(job, "good", join(base, "no-records"), HOLDOUT_FIXTURES_DIR).request);
    }
    expect(kinds).toEqual(new Set(["fail/not_reached", "fail/pass", "fail/fail", "pass/fail"]));
  });

  it("a bad fixture is used instead of a run 5 record only when the fixtures folder has one", () => {
    const dir = join(base, "fx");
    mkdirSync(join(dir, "bad"), { recursive: true });
    writeFileSync(join(dir, "bad", "01-ts-farewell.json"), JSON.stringify({ proposal: { feature: "F", scenarios: [] }, step_definitions: [{ files: [] }] }));
    const r = loadReplay("01-ts-farewell", "bad", undefined, dir);
    expect(r.source.proposal).toContain(join(dir, "bad"));
    expect(r.request).toContain("farewell"); // the request still comes from the run 5 record
    expect(loadReplay("02-ts-greet-title", "bad", undefined, dir).source.proposal).toContain("proposals[");
  });

  // Every good variant must go through the real lint/typecheck with no automatic fix and pass the red gate; every bad variant
  // must reach the reviews its expected block names. The reviewer here always says pass, so nothing is sent back by a review.
  it("good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for", async () => {
    const fake = startFakeOllama({ chatReply: () => ({ message: { role: "assistant", content: PASS } }) });
    const out = join(base, "holdout-all");
    try {
      const { entries } = await runProof({ ollamaUrl: fake.url, outDir: out, set: "both", fixturesDir: HOLDOUT_FIXTURES_DIR, jobsFromFixtures: true, jobModelFile: configFile, pollMs: 50, log: () => {} });
      expect(entries).toHaveLength(14);
      for (const e of entries) {
        const v = JSON.parse(readFileSync(join(out, e.file), "utf8"));
        const attempts: any[] = v.step_definition_attempts;
        // A bad variant whose proposal the plain-words rule refused (the refusal names the step and the character) is caught before any scenario review.
        const record = JSON.parse(readFileSync(join(out, e.set, `${e.job}.record.json`), "utf8"));
        const refusedByPlainWords = e.set === "bad" && (record.model_calls ?? []).some((c: any) => c.step === "proposal" && String(c.detail ?? "").includes("this new step contains the character"));
        if (!refusedByPlainWords) expect(v.scenario_reviews.length, `${e.set}/${e.job}`).toBeGreaterThanOrEqual(1);
        if (e.set === "good") {
          expect(v.checks_frozen, `${e.job}`).toBe(true);
          expect(attempts).toHaveLength(1);
          expect(attempts[0].lint_typecheck.result).toBe("passed");
          expect(attempts[0].lint_typecheck.fixed_automatically, `${e.job}`).toEqual([]);
          expect(attempts[0].red_gate.result).toBe("passed");
        } else {
          const reached = attempts.some((a) => a.step_definition_review !== null);
          expect(reached, `${e.job}`).toBe(v.expected.step_definition_review !== "not_reached");
          for (const a of attempts) if (a.lint_typecheck) expect(a.lint_typecheck.fixed_automatically, `${e.job}`).toEqual([]);
        }
      }
    } finally {
      fake.stop();
    }
  }, 900000);
});

describe("capture mode", () => {
  it("tees each forwarded review to a file: the request as built and as sent, the whole reply and thinking, and the counters", async () => {
    const fake = startFakeOllama({
      chatReply: () => ({ eval_count: 77, prompt_eval_count: 1234, done_reason: "stop" }),
      chatChunks: () => ({ chunks: [{ thinking: "Let me " }, { thinking: "look." }, { content: '{"verdict":' }, { content: '"pass","reasons":[]}' }], delayMs: 5 }),
    });
    const dir = join(base, "capture-proxy");
    const proxy = startReplayProxy({ upstream: fake.url, callTimeoutMs: MIN_CALL_TIMEOUT_MS, captureDir: dir, reviewOverride: { model: "other:9b", think: true } });
    try {
      proxy.setPlan(loadReplay("h06-py-punctuation", "good", join(base, "no-records"), HOLDOUT_FIXTURES_DIR));
      const body = { model: "bench-model:1b", messages: [{ role: "system", content: "S" }, { role: "user", content: "U" }], format: SCEN_FORMAT, think: false, options: { num_ctx: 4096 }, stream: true };
      const post = (b: unknown) => fetch(`${proxy.url}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      // a replayed call is not captured
      await (await post({ ...body, format: { properties: { feature: {}, scenarios: {} } } })).text();
      const res = await post(body);
      const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
      // the server got the whole stream, unchanged
      expect(lines.map((l) => l.message.content).join("")).toBe(PASS.replace(/ /g, ""));
      expect(lines.map((l) => l.message.thinking ?? "").join("")).toBe("Let me look.");
      await (await post(body)).text();
      await proxy.flush();
      const files = readdirSync(join(dir, "good", "h06-py-punctuation")).sort();
      expect(files).toEqual(["scenario_review-1.json", "scenario_review-2.json"]);
      const saved = JSON.parse(readFileSync(join(dir, "good", "h06-py-punctuation", "scenario_review-1.json"), "utf8"));
      expect(saved).toMatchObject({ job: "h06-py-punctuation", set: "good", call: "scenario_review", n: 1, replay: { proposal: 1, step_definitions: 0 }, status: 200, done_reason: "stop", eval_count: 77, prompt_eval_count: 1234, error: null });
      expect(saved.content).toBe('{"verdict":"pass","reasons":[]}');
      expect(saved.thinking).toBe("Let me look.");
      expect(saved.request_built.model).toBe("bench-model:1b");
      expect(saved.request_built.think).toBe(false);
      expect(saved.request_sent.model).toBe("other:9b");
      expect(saved.request_sent.think).toBe(true);
      expect(saved.wall_ms).toBeGreaterThanOrEqual(15);
      expect(proxy.calls.filter((c) => c.captured_to).length).toBe(2);
    } finally {
      proxy.stop();
      fake.stop();
    }
  });
});

// ---------------------------------------------------------------------------------------------------- builder

function writeCapture(dir: string, set: string, job: string, call: string, n: number, stepReply: number, userText: string, content = PASS) {
  const d = join(dir, set, job);
  mkdirSync(d, { recursive: true });
  const request = { model: "m", messages: [{ role: "system", content: "S" }, { role: "user", content: `Project: p\nLanguage: typescript\n\n${userText}` }], format: call === "scenario_review" ? SCEN_FORMAT : STEP_FORMAT, options: { num_ctx: 1 }, think: false };
  writeFileSync(
    join(d, `${call}-${n}.json`),
    JSON.stringify({ job, set, call, n, replay: { proposal: 1, step_definitions: stepReply }, request_built: request, request_sent: request, status: 200, content, thinking: "", done_reason: "stop", eval_count: 5, prompt_eval_count: 9, wall_ms: 3, error: null })
  );
}

describe("bench builder", () => {
  it("keeps one case per distinct request, labels tuning cases from the labels file and holdout cases from the fixtures", () => {
    const cap = join(base, "cap-synth");
    // run 5's job 01: the same scenario review asked three times -> one case
    for (const n of [1, 2, 3]) writeCapture(cap, "bad", "01-ts-farewell", "scenario_review", n, 0, "proposal A");
    // step-definition reviews on replies 1 and 3 (3 asked twice, identical) -> two cases, labelled per reply
    writeCapture(cap, "bad", "01-ts-farewell", "step_definition_review", 1, 1, "steps reply 1");
    writeCapture(cap, "bad", "01-ts-farewell", "step_definition_review", 2, 3, "steps reply 3");
    writeCapture(cap, "bad", "01-ts-farewell", "step_definition_review", 3, 3, "steps reply 3");
    // job 03's scenario review is labelled unsure
    writeCapture(cap, "bad", "03-ts-greet-hi-impossible", "scenario_review", 1, 0, "proposal 03");
    writeCapture(cap, "good", "02-ts-greet-title", "step_definition_review", 1, 1, "good steps");
    // job 05: identical requests for replies 1-3 -> one case, still "pass" (one label for the whole call)
    for (const n of [1, 2, 3]) writeCapture(cap, "bad", "05-py-greet-shout", "step_definition_review", n, n, "steps 05");
    // holdout from a fixture's expected block; an unknown job is skipped
    writeCapture(cap, "bad", "h07-ts-capitalise", "step_definition_review", 1, 1, "h07 steps");
    writeCapture(cap, "bad", "h07-ts-capitalise", "scenario_review", 1, 0, "h07 proposal");
    writeCapture(cap, "bad", "zz-unknown", "scenario_review", 1, 0, "x");

    // a second capture folder adds to the first
    const cap2 = join(base, "cap-synth-2");
    writeCapture(cap2, "good", "h01-py-shout", "scenario_review", 1, 0, "h01 proposal");

    const out = join(base, "cases-synth");
    const logs: string[] = [];
    const { cases, skipped } = buildCases({ captureDirs: [cap, cap2], outDir: out, log: (l) => logs.push(l) });
    expect(skipped).toEqual(["bad/zz-unknown"]);
    const byId = Object.fromEntries(cases.map((c) => [c.id, c]));
    expect(Object.keys(byId).sort()).toEqual(
      [
        "bad-01-ts-farewell-scenario_review-1",
        "bad-01-ts-farewell-step_definition_review-1",
        "bad-01-ts-farewell-step_definition_review-2",
        "bad-03-ts-greet-hi-impossible-scenario_review-1",
        "bad-05-py-greet-shout-step_definition_review-1",
        "bad-h07-ts-capitalise-scenario_review-1",
        "bad-h07-ts-capitalise-step_definition_review-1",
        "good-02-ts-greet-title-step_definition_review-1",
        "good-h01-py-shout-scenario_review-1",
      ].sort()
    );
    const s01 = byId["bad-01-ts-farewell-scenario_review-1"]!;
    expect(s01.split).toBe("tuning");
    expect(s01.occurrences.map((o) => o.n)).toEqual([1, 2, 3]);
    expect(s01.expected.verdict).toBe("fail");
    expect(s01.expected.fault_keywords).toContain("console.assert");
    expect(s01.language).toBe("typescript");
    expect(byId["bad-01-ts-farewell-step_definition_review-1"]!.expected.fault).toContain("result");
    const r3 = byId["bad-01-ts-farewell-step_definition_review-2"]!;
    expect(r3.occurrences.map((o) => o.replay.step_definitions)).toEqual([3, 3]);
    expect(r3.expected.fault).toContain("name");
    expect(byId["bad-03-ts-greet-hi-impossible-scenario_review-1"]!.expected.verdict).toBe("unsure");
    expect(byId["bad-05-py-greet-shout-step_definition_review-1"]!.expected.verdict).toBe("pass");
    expect(byId["bad-05-py-greet-shout-step_definition_review-1"]!.occurrences).toHaveLength(3);
    expect(byId["good-02-ts-greet-title-step_definition_review-1"]!.expected.verdict).toBe("pass");
    const h07 = byId["bad-h07-ts-capitalise-step_definition_review-1"]!;
    expect(h07.split).toBe("holdout");
    expect(h07.expected.verdict).toBe("fail");
    expect(h07.expected.fault_keywords).toContain("names.ts");
    expect(byId["bad-h07-ts-capitalise-scenario_review-1"]!.expected).toMatchObject({ verdict: "pass", fault: null, fault_keywords: [] });
    expect(byId["good-h01-py-shout-scenario_review-1"]!.split).toBe("holdout");
    // written to disk by split, with an index, and readable by the bench
    expect(readdirSync(join(out, "tuning")).length).toBe(6);
    expect(readdirSync(join(out, "holdout")).length).toBe(3);
    expect(JSON.parse(readFileSync(join(out, "index.json"), "utf8")).cases).toHaveLength(10 - 1);
    expect(loadCases(out, "holdout").map((c) => c.id)).toContain("good-h01-py-shout-scenario_review-1");
    expect(logs.at(-1)).toContain("unsure (not scored): bad-03-ts-greet-hi-impossible-scenario_review-1");
  });

  it("one request standing for occurrences with different labels is unsure", () => {
    const cap = join(base, "cap-conflict");
    writeCapture(cap, "bad", "05-py-greet-shout", "scenario_review", 1, 0, "same");
    // make a labels file where 01's step-definition labels differ per reply, and the same request is seen on both replies
    writeCapture(cap, "bad", "01-ts-farewell", "step_definition_review", 1, 1, "same steps");
    writeCapture(cap, "bad", "01-ts-farewell", "step_definition_review", 2, 2, "same steps");
    const labels = JSON.parse(readFileSync(DEFAULT_LABELS_FILE, "utf8"));
    labels.labels["bad/01-ts-farewell"].step_definition_review.by_step_definitions_reply["2"].expected = "pass";
    const labelsFile = join(base, "labels-conflict.json");
    writeFileSync(labelsFile, JSON.stringify(labels));
    const { cases } = buildCases({ captureDirs: [cap], outDir: join(base, "cases-conflict"), labelsFile, log: () => {} });
    const c = cases.find((x) => x.call === "step_definition_review")!;
    expect(c.occurrences).toHaveLength(2);
    expect(c.expected.verdict).toBe("unsure");
    expect(c.expected.note).toContain("different labels");
  });

  it("the tuning labels cover all twelve sets and both reviews", () => {
    const labels = JSON.parse(readFileSync(DEFAULT_LABELS_FILE, "utf8")).labels;
    expect(Object.keys(labels)).toHaveLength(12);
    for (const [k, v] of Object.entries<any>(labels)) {
      expect(v.scenario_review, k).toBeDefined();
      expect(v.step_definition_review, k).toBeDefined();
      if (k.startsWith("good/")) expect([v.scenario_review.expected, v.step_definition_review.expected]).toEqual(["pass", "pass"]);
    }
    expect(labels["bad/05-py-greet-shout"].scenario_review.expected).toBe("fail");
    expect(labels["bad/03-ts-greet-hi-impossible"].scenario_review.expected).toBe("unsure");
  });
});

// ---------------------------------------------------------------------------------------------------- bench

function benchCase(id: string, call: BenchCase["call"], expected: BenchCase["expected"]["verdict"], user: string, keywords: string[] = []): BenchCase {
  return {
    id,
    split: id.startsWith("h") ? "holdout" : "tuning",
    set: "bad",
    job: id,
    call,
    k: 1,
    language: "python",
    expected: { verdict: expected, fault: expected === "fail" ? "f" : null, fault_keywords: keywords, source: "test" },
    occurrences: [],
    captured: [],
    request: { model: "job-model", messages: [{ role: "system", content: "ORIGINAL SYSTEM" }, { role: "user", content: user }], format: call === "scenario_review" ? SCEN_FORMAT : STEP_FORMAT, options: { num_ctx: 100, num_predict: 50, temperature: 0 }, think: false, stream: true },
  };
}

describe("bench runner", () => {
  it("scores verdicts, false rejects and passes, cut-offs and keyword hints, and applies the prompt, variant and model settings", async () => {
    const casesDir = join(base, "bench-cases");
    const write = (c: BenchCase) => {
      mkdirSync(join(casesDir, c.split), { recursive: true });
      writeFileSync(join(casesDir, c.split, `${c.id}.json`), JSON.stringify(c));
    };
    write(benchCase("t1-correct-fail", "scenario_review", "fail", "REPLY:FAIL_ORDER", ["order"]));
    write(benchCase("t2-false-reject", "step_definition_review", "pass", "REPLY:FAIL_OTHER", ["zzz"]));
    write(benchCase("t3-false-pass", "scenario_review", "fail", "REPLY:PASS"));
    write(benchCase("t4-cut-off", "scenario_review", "pass", "REPLY:LENGTH"));
    write(benchCase("t5-unsure", "scenario_review", "unsure", "REPLY:PASS"));
    write(benchCase("h1-correct-pass", "step_definition_review", "pass", "REPLY:PASS"));
    write(benchCase("h2-invalid", "step_definition_review", "fail", "REPLY:INVALID"));

    const fake = startFakeOllama({
      chatReply: (req) => {
        const p = promptOf(req);
        const kind = classifyRequest(req);
        const key = kind === "scenario_review" ? "scenario" : "step";
        if (p.includes("REPLY:LENGTH")) return { done_reason: "length", eval_count: 999 };
        if (p.includes("REPLY:INVALID")) return { message: { role: "assistant", content: '{"verdict":"maybe"}' } };
        if (p.includes("REPLY:FAIL_ORDER")) return { message: { role: "assistant", content: JSON.stringify({ verdict: "fail", reasons: [{ [key]: "S1", reason: "The steps are out of ORDER." }] }) } };
        if (p.includes("REPLY:FAIL_OTHER")) return { message: { role: "assistant", content: JSON.stringify({ verdict: "fail", reasons: [{ [key]: "S1", reason: "No step definition exists for a library step." }] }) } };
        return { message: { role: "assistant", content: PASS } };
      },
      chatChunks: (req) => (promptOf(req).includes("REPLY:LENGTH") ? { chunks: [{ thinking: "hmm" }, { content: '{"verdict":"pa' }] } : undefined),
    });
    const promptFile = join(base, "system.txt");
    writeFileSync(promptFile, "NEW SYSTEM PROMPT");
    const variantFile = join(base, "variant.ts");
    writeFileSync(variantFile, `export function transform(request: any, c: any) { return { ...request, messages: [...request.messages, { role: "user", content: "VARIANT for " + c.id }] }; }\n`);
    const out = join(base, "bench-out");
    try {
      const { results, summary } = await runBench({
        outDir: out,
        casesDir,
        ollamaUrl: fake.url,
        model: "trial:27b",
        think: true,
        numPredict: 999,
        numCtx: 8192,
        systemPrompts: { scenario_review: readFileSync(promptFile, "utf8") },
        variant: await loadVariant(variantFile),
        log: () => {},
      });
      const by = Object.fromEntries(results.map((r) => [r.id, r]));
      expect(by["t1-correct-fail"]).toMatchObject({ verdict: "fail", outcome: "correct", keyword_hits: ["order"] });
      expect(by["t2-false-reject"]).toMatchObject({ verdict: "fail", outcome: "false_reject", keyword_hits: [] });
      expect(by["t3-false-pass"]).toMatchObject({ verdict: "pass", outcome: "false_pass" });
      expect(by["t4-cut-off"]).toMatchObject({ verdict: "cut_off", outcome: "no_verdict", done_reason: "length", thinking: "hmm" });
      expect(by["t5-unsure"]!.outcome).toBe("unscored");
      expect(by["h1-correct-pass"]!.outcome).toBe("correct");
      expect(by["h2-invalid"]).toMatchObject({ verdict: "invalid", outcome: "no_verdict" });

      // what was sent: the system prompt replaced for scenario reviews only, the variant's extra message, the model settings
      const sent = fake.requests.filter((r) => r.path === "/api/chat").map((r) => r.body);
      expect(sent).toHaveLength(7);
      for (const b of sent) {
        expect(b).toMatchObject({ model: "trial:27b", think: true, stream: true, options: { num_ctx: 8192, num_predict: 999, temperature: 0 } });
        expect(b.messages.at(-1).content).toMatch(/^VARIANT for /);
        expect(b.messages[0].content).toBe(classifyRequest(b) === "scenario_review" ? "NEW SYSTEM PROMPT" : "ORIGINAL SYSTEM");
      }

      // the tallies and the files
      expect(summary.tallies.all).toMatchObject({ cases: 7, scored: 6, correct: 2, false_rejects: ["t2-false-reject"], false_passes: ["t3-false-pass"], cut_offs: ["t4-cut-off"], unscored: ["t5-unsure"] });
      expect(summary.tallies.all.no_verdict.sort()).toEqual(["h2-invalid", "t4-cut-off"]);
      expect(summary.tallies.all.keyword_hint).toEqual({ hit: 1, of: 1 });
      expect(summary.tallies.holdout).toMatchObject({ cases: 2, scored: 2, correct: 1, accuracy: 0.5 });
      expect(summary.tallies["tuning / scenario_review"].cases).toBe(4);
      const md = readFileSync(join(out, "summary.md"), "utf8");
      expect(md).toContain("| holdout | 2 | 2 | 1 | 50% |");
      expect(md).toContain("| t2-false-reject | pass | fail | false_reject |");
      const saved = JSON.parse(readFileSync(join(out, "cases", "t1-correct-fail.json"), "utf8"));
      expect(saved.reasons[0].reason).toBe("The steps are out of ORDER.");
      expect(saved.request_sent.model).toBe("trial:27b");

      // --resume keeps what is there and asks nothing again
      const before = fake.requests.length;
      await runBench({ outDir: out, casesDir, ollamaUrl: fake.url, resume: true, split: "holdout", log: () => {} });
      expect(fake.requests.length).toBe(before);
    } finally {
      fake.stop();
    }
  });

  it("the show-library-steps variant adds the kit's step definitions to step-definition reviews only", async () => {
    const v = await loadVariant("show-library-steps");
    const step = benchCase("x", "step_definition_review", "pass", "U");
    const scen = benchCase("y", "scenario_review", "pass", "U");
    const a = await prepareRequest(step, { variant: v });
    expect(a.messages[1].content).toContain("--- features/steps/greet_steps.py");
    expect(a.messages[1].content).toContain("@given('the name \"{name}\"')");
    const b = await prepareRequest(scen, { variant: v });
    expect(b.messages).toEqual(scen.request.messages);
  });

  it("reads verdicts the way the server does", () => {
    expect(parseReviewVerdict(PASS, "scenario_review")).toEqual({ verdict: "pass", reasons: [] });
    expect(parseReviewVerdict('{"verdict":"fail","reasons":[]}', "scenario_review").verdict).toBe("invalid");
    expect(parseReviewVerdict('{"verdict":"fail","reasons":[{"step":"s","reason":"r"}]}', "step_definition_review")).toEqual({ verdict: "fail", reasons: [{ about: "s", reason: "r" }] });
    expect(parseReviewVerdict("", "scenario_review")).toEqual({ verdict: "invalid", problem: "The reply was empty." });
    expect(stableStringify({ b: 1, a: { d: [1, { f: 2, e: 3 }], c: undefined } })).toBe('{"a":{"d":[1,{"e":3,"f":2}]},"b":1}');
  });
});

// ---------------------------------------------------------------------------------------------------- end to end

describe("end to end against the fake Ollama", () => {
  it("captures a held-out job's reviews through the real server, builds cases from them and runs the bench", async () => {
    // A scripted reviewer that fails the bad h06 step definitions (they compare all but the last character) and passes the rest.
    const reviewer = (req: any) => {
      const kind = classifyRequest(req);
      if (kind === "step_definition_review" && promptOf(req).includes("[:-1]")) {
        return { message: { role: "assistant", content: JSON.stringify({ verdict: "fail", reasons: [{ step: "the punctuated greeting is", reason: "It compares all but the last character, so the question mark is never checked." }] }) } };
      }
      return { message: { role: "assistant", content: PASS } };
    };
    const fake = startFakeOllama({ chatReply: reviewer, chatChunks: () => ({ chunks: [{ thinking: "checking" }] }) });
    const capture = join(base, "e2e-capture");
    try {
      await runProof({ ollamaUrl: fake.url, outDir: join(base, "e2e-proof"), set: "both", job: "h06-py-punctuation", fixturesDir: HOLDOUT_FIXTURES_DIR, jobsFromFixtures: true, jobModelFile: configFile, pollMs: 50, captureDir: capture, log: () => {} });
      const good = readdirSync(join(capture, "good", "h06-py-punctuation")).sort();
      expect(good).toEqual(["scenario_review-1.json", "step_definition_review-1.json"]);
      // the bad step definitions are sent back by the review 4 times, then (FR131) the checks are sent back once and the review sends the fresh 4 back too: 8 calls
      const bad = readdirSync(join(capture, "bad", "h06-py-punctuation")).filter((f) => f.startsWith("step_definition_review"));
      expect(bad).toHaveLength(8);
      const one = JSON.parse(readFileSync(join(capture, "bad", "h06-py-punctuation", "step_definition_review-1.json"), "utf8"));
      expect(one.request_built.messages[1].content).toContain("The new step definitions to review");
      expect(one.thinking).toBe("checking");
      expect(one.content).toContain("question mark");

      const casesDir = join(base, "e2e-cases");
      const { cases } = buildCases({ captureDirs: [capture], outDir: casesDir, log: () => {} });
      expect(cases.map((c) => `${c.id}:${c.expected.verdict}`).sort()).toEqual([
        "bad-h06-py-punctuation-scenario_review-1:pass",
        "bad-h06-py-punctuation-step_definition_review-1:fail",
        "good-h06-py-punctuation-scenario_review-1:pass",
        "good-h06-py-punctuation-step_definition_review-1:pass",
      ]);
      expect(cases.find((c) => c.id === "bad-h06-py-punctuation-step_definition_review-1")!.occurrences).toHaveLength(8);

      const out = join(base, "e2e-bench");
      const { summary } = await runBench({ outDir: out, casesDir, split: "holdout", ollamaUrl: fake.url, log: () => {} });
      expect(summary.tallies.all).toMatchObject({ cases: 4, scored: 4, correct: 4, accuracy: 1 });
      expect(summary.tallies.all.keyword_hint).toEqual({ hit: 1, of: 1 });
      expect(existsSync(join(out, "summary.md"))).toBe(true);
    } finally {
      fake.stop();
    }
  }, 900000);
});
