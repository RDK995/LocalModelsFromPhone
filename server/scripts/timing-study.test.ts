import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startFakeOllama, type FakeOllama } from "./fake-ollama";
import {
  classifyDecision,
  DECISION_SCHEMA,
  loadEdits,
  parseSearchReplaceBlocks,
  runStudy,
  scoreEdit,
  stripCodeFence,
  STUDY_NUM_CTX,
  ToolError,
} from "./timing-study";

const MODEL = "qwen3:30b";
let fake: FakeOllama;
let outDir: string;
beforeEach(() => {
  fake = startFakeOllama();
  outDir = mkdtempSync(join(tmpdir(), "timing-study-"));
});
afterEach(() => fake.stop());

const run = (measures = [1, 2, 3], model = MODEL) =>
  runStudy({ model, outDir, ollamaUrl: fake.url, measures, log: () => {} });
const chats = () => fake.requests.filter((r) => r.path === "/api/chat");

describe("measurement 1 (speed)", () => {
  test("three sizes, each cold after an unload and warm, figures computed from the counts", async () => {
    const s = await run([1]);
    expect(s.speed.map((x) => x.size_label)).toEqual(["4k", "16k", "32k"]);
    for (const x of s.speed) {
      expect(x.cold.prompt_eval_count).toBeGreaterThan(0);
      expect(x.warm.prompt_eval_count).toBeGreaterThan(0);
      const c = x.cold;
      expect(c.prefill_tok_s).toBeCloseTo(c.prompt_eval_count! / (c.prompt_eval_duration! / 1e9), 6);
      expect(c.decode_tok_s).toBeCloseTo(c.eval_count! / (c.eval_duration! / 1e9), 6);
      expect(c.load_duration).toBeGreaterThan(0);
      expect(x.warm.load_duration ?? 0).toBe(0);
    }
    const counts = s.speed.map((x) => x.cold.prompt_eval_count!);
    expect(counts[0]!).toBeGreaterThan(3000);
    expect(counts[0]!).toBeLessThan(5500);
    expect(counts[1]!).toBeGreaterThan(14000);
    expect(counts[1]!).toBeLessThan(19000);
    expect(counts[2]!).toBeGreaterThan(29000);
    expect(counts[2]!).toBeLessThan(36000);
    // order: every cold chat is immediately preceded by an unload
    const seq = fake.requests.filter(
      (r) => r.path === "/api/chat" || (r.path === "/api/generate" && r.body.keep_alive === 0),
    );
    const chatIdx = seq.map((r, i) => (r.path === "/api/chat" ? i : -1)).filter((i) => i >= 0);
    // the first two chats are the calibration calls, then cold/warm pairs
    expect(chatIdx.length).toBe(8);
    for (const i of [2, 4, 6]) expect(seq[chatIdx[i]! - 1]!.path).toBe("/api/generate");
  });

  test("calibrated sizes land within 15% of the targets under a content-sensitive tokenizer; chars/4 would miss", async () => {
    const s = await run([1, 2]);
    const targets = [4096, 16384, 32768];
    expect(s.speed.map((x) => x.target_tokens)).toEqual(targets);
    for (const x of s.speed) {
      for (const c of [x.cold, x.warm]) {
        expect(c.target_tokens).toBe(x.target_tokens);
        expect(Math.abs(c.prompt_eval_count! / x.target_tokens - 1)).toBeLessThan(0.15);
        expect(c.size_ratio).toBeCloseTo(c.prompt_eval_count! / x.target_tokens, 6);
      }
      expect(STUDY_NUM_CTX).toBeGreaterThan(x.cold.prompt_eval_count! + 128);
    }
    const first = s.cache!.first;
    expect(first.target_tokens).toBe(16384);
    expect(Math.abs(first.prompt_eval_count! / 16384 - 1)).toBeLessThan(0.15);
    // the fake really models the defect: for every sized prompt a chars/4 estimate misses its count by far more than 15%
    const prompts = chats().slice(2).map((c) => c.body.messages[0].content as string).filter((t) => t.length > 3000);
    expect(prompts.length).toBe(8); // 3 sizes x cold/warm + 2 cache calls (the first two chats are calibration)
    for (const t of prompts) {
      const near = [4096, 16384, 32768].some((n) => Math.abs(t.length / 4 / n - 1) <= 0.15);
      expect(near).toBe(false);
    }
    // cold and warm prompts differ
    expect(new Set(prompts).size).toBe(prompts.length);
    expect(s.errors).toEqual([]);
    expect(s.calibration!.tokens_per_line).toBeGreaterThan(1);
  });

  test("a size outside 15% of target is a warning in errors, not a failure", async () => {
    fake.stop();
    fake = startFakeOllama({ chatReply: () => ({ prompt_eval_count: 100 }) });
    const s = await run([1]);
    expect(s.speed.length).toBe(3);
    expect(s.errors.some((e) => e.includes("size warning"))).toBe(true);
  });

  test("null figure when a duration is zero", async () => {
    fake.stop();
    fake = startFakeOllama({ chatReply: () => ({ eval_duration: 0 }) });
    const s = await run([1]);
    expect(s.speed[0]!.cold.decode_tok_s).toBeNull();
  });

  test("a failed call is recorded, not fatal", async () => {
    fake.stop();
    fake = startFakeOllama({ chatReply: () => ({ __status: 500 }) });
    const s = await run([1]);
    expect(s.speed[0]!.cold.error).toBeTruthy();
    expect(s.speed.length).toBe(3);
  });
});

describe("measurement 2 (cache reuse)", () => {
  test("same prefix twice with a new suffix records both calls", async () => {
    const s = await run([2]);
    const c = s.cache!;
    expect(c.first.prompt_eval_count).toBeGreaterThan(14000);
    expect(c.second.prompt_eval_count).toBeLessThan(c.first.prompt_eval_count!);
    expect(c.first.prompt_eval_duration).toBeGreaterThan(0);
    expect(c.second.wall_ms).toBeGreaterThanOrEqual(0);
    expect(c.ratio_prompt_eval_count).toBeCloseTo(c.second.prompt_eval_count! / c.first.prompt_eval_count!, 6);
    expect(c.ratio_prompt_eval_duration).toBeLessThan(1);
  });
});

describe("measurement 3 (load)", () => {
  test("records load_duration after an unload and the /api/ps entry", async () => {
    const s = await run([3]);
    expect(s.load!.load_duration_ms).toBeGreaterThan(0);
    expect(s.load!.ps!.size).toBeGreaterThan(0);
    expect(s.load!.ps!.size_vram).toBeGreaterThan(0);
    expect(s.load!.ps!.context_length).toBe(STUDY_NUM_CTX);
  });
});

describe("every call", () => {
  test("uses the exact tag, think false, stream false and one num_ctx; raw file per request", async () => {
    await run();
    expect(chats().length).toBeGreaterThan(0);
    for (const r of chats()) {
      expect(r.body.model).toBe(MODEL);
      expect(r.body.think).toBe(false);
      expect(r.body.stream).toBe(false);
      expect(r.body.options.num_ctx).toBe(STUDY_NUM_CTX);
    }
    const files = readdirSync(join(outDir, "raw")).sort();
    expect(files.length).toBe(fake.requests.length);
    expect(files[0]!).toMatch(/^001-.*\.json$/);
    const raw = JSON.parse(readFileSync(join(outDir, "raw", files[files.length - 1]!), "utf8"));
    expect(Object.keys(raw).sort()).toEqual(["endpoint", "label", "request", "response", "started_at", "status", "wall_ms"]);
    expect(existsSync(join(outDir, "summary.json"))).toBe(true);
    const sum = JSON.parse(readFileSync(join(outDir, "summary.json"), "utf8"));
    expect(sum.model).toBe(MODEL);
    expect(sum.show.format).toBe("gguf");
  });
});

describe("guards", () => {
  test("an MLX tag is refused and nothing is sent to /api/chat", async () => {
    for (const tag of ["qwen3:30b-mlx", "x:nvfp4", "Foo-MLX"]) {
      await expect(run([1, 2, 3], tag)).rejects.toBeInstanceOf(ToolError);
    }
    expect(chats().length).toBe(0);
  });
  test("unreachable Ollama is a tool error", async () => {
    await expect(
      runStudy({ model: MODEL, outDir, ollamaUrl: "http://127.0.0.1:1", measures: [1], log: () => {} }),
    ).rejects.toBeInstanceOf(ToolError);
  });
  test("an unknown measurement number is a tool error", async () => {
    await expect(run([9])).rejects.toBeInstanceOf(ToolError);
  });
});

describe("restore", () => {
  test("reloads a model that was resident before, with its previous context_length", async () => {
    fake.preload("other:8b", 8192);
    const s = await run([3]);
    expect(s.restore.before).toEqual([{ name: "other:8b", context_length: 8192 }]);
    expect(s.restore.restored).toBe(true);
    expect(s.restore.after).toEqual([{ name: "other:8b", context_length: 8192 }]);
    const reload = fake.requests.filter((r) => r.path === "/api/generate" && r.body.model === "other:8b").pop()!;
    expect(reload.body.keep_alive).toBe(-1);
    expect(reload.body.options.num_ctx).toBe(8192);
  });
  test("restores even when a measurement throws", async () => {
    fake.preload("other:8b", 8192);
    fake.stop();
    fake = startFakeOllama();
    fake.preload("other:8b", 8192);
    // measure 3 reads size from /api/ps; a throwing log callback makes the measurement itself throw
    let n = 0;
    const s = await runStudy({
      model: MODEL,
      outDir,
      ollamaUrl: fake.url,
      measures: [3],
      log: (m) => {
        if (m.includes("measurement 3") && n++ === 0) throw new Error("boom");
      },
    });
    expect(s.errors.length).toBe(1);
    expect(s.restore.restored).toBe(true);
  });
});

const VALID = JSON.stringify({ action: "read_file", path: "src/a.ts", start_line: 1, end_line: 20 });

describe("classifyDecision", () => {
  test("valid for each action shape", () => {
    const ok = [
      VALID,
      { action: "search", query: "foo" },
      { action: "edit", path: "a.ts", search: "x", replace: "y" },
      { action: "run_check", check: "test" },
      { action: "finish", summary: "done" },
    ];
    for (const a of ok) expect(classifyDecision({ content: typeof a === "string" ? a : JSON.stringify(a) })).toBe("valid");
  });
  test("invalid: unparseable, unknown action, missing or wrong-typed field, non-object", () => {
    for (const c of ["not json", '{"action":"dance"}', '{"action":"search"}', '{"action":"search","query":5}', "[1]", "42", "{}"]) {
      expect(classifyDecision({ content: c })).toBe("invalid");
    }
  });
  test("invalid: a property the action does not allow (additionalProperties false)", () => {
    expect(classifyDecision({ content: '{"action":"search","query":"x","path":"y"}' })).toBe("invalid");
  });
  test("empty: missing, empty or whitespace-only content", () => {
    for (const c of [undefined, "", "  \n\t"]) expect(classifyDecision({ content: c })).toBe("empty");
  });
  test("thinking_leaked: tags in content (any case) or a non-empty thinking field", () => {
    expect(classifyDecision({ content: "<think>hmm</think>" + VALID })).toBe("thinking_leaked");
    expect(classifyDecision({ content: "</THINK>" + VALID })).toBe("thinking_leaked");
    expect(classifyDecision({ content: VALID, thinking: "let me see" })).toBe("thinking_leaked");
    expect(classifyDecision({ content: "", thinking: "x" })).toBe("thinking_leaked");
    expect(classifyDecision({ content: VALID, thinking: "" })).toBe("valid");
  });
});

describe("DECISION_SCHEMA (the schema sent in `format`)", () => {
  test("one anyOf object per action with its own required fields and no extra properties", () => {
    const alts = (DECISION_SCHEMA as any).anyOf as any[];
    expect(alts.length).toBe(5);
    const byAction = Object.fromEntries(alts.map((a) => [a.properties.action.enum[0], a]));
    const required: Record<string, string[]> = {
      read_file: ["path", "start_line", "end_line"],
      search: ["query"],
      edit: ["path", "search", "replace"],
      run_check: ["check"],
      finish: ["summary"],
    };
    expect(Object.keys(byAction).sort()).toEqual(Object.keys(required).sort());
    for (const [action, fields] of Object.entries(required)) {
      const a = byAction[action];
      expect(a.properties.action.enum).toEqual([action]);
      expect([...a.required].sort()).toEqual(["action", ...fields].sort());
      expect(Object.keys(a.properties).sort()).toEqual(["action", ...fields].sort());
      expect(a.additionalProperties).toBe(false);
    }
    expect(byAction.read_file.properties.start_line.type).toBe("integer");
  });
});

describe("measurement 4 (JSON decision validity)", () => {
  test("100 decisions with a format schema, each reply counted in the right bucket", async () => {
    fake.stop();
    let i = 0;
    fake = startFakeOllama({
      chatReply: () => {
        const k = i++ % 10;
        if (k <= 4) return { message: { role: "assistant", content: VALID } };
        if (k === 5) return { message: { role: "assistant", content: "{oops" } };
        if (k === 6) return { message: { role: "assistant", content: '{"action":"dance"}' } };
        if (k === 7) return { message: { role: "assistant", content: "" } };
        if (k === 8) return { message: { role: "assistant", content: "<think>x</think>" + VALID } };
        return { message: { role: "assistant", content: VALID, thinking: "reasoning" } };
      },
    });
    const s = await run([4]);
    expect(chats().length).toBe(100);
    for (const c of chats()) {
      expect(c.body.format).toEqual(DECISION_SCHEMA);
      expect(c.body.think).toBe(false);
      expect(c.body.model).toBe(MODEL);
      expect(c.body.stream).toBe(false);
      expect(c.body.keep_alive).toBe(-1);
      expect(c.body.options.num_ctx).toBe(STUDY_NUM_CTX);
    }
    expect(new Set(chats().map((c) => c.body.messages[0].content)).size).toBeGreaterThan(50);
    const d = s.decisions!;
    expect(d.requested).toBe(100);
    expect([d.valid, d.invalid, d.empty, d.thinking_leaked]).toEqual([50, 20, 10, 20]);
    expect(d.valid + d.invalid + d.empty + d.thinking_leaked).toBe(100);
    expect(d.per_call.length).toBe(100);
    expect(d.per_call.map((p) => p.index)).toEqual(Array.from({ length: 100 }, (_, n) => n));
    expect(d.per_call.every((p) => typeof p.wall_ms === "number")).toBe(true);
    const raw = readdirSync(join(outDir, "raw")).filter((f) => f.includes("decision"));
    expect(raw.length).toBe(100);
    expect(s.errors).toEqual([]);
  });

  test("a failed HTTP call counts as invalid with the error recorded", async () => {
    fake.stop();
    let i = 0;
    fake = startFakeOllama({ chatReply: () => (i++ === 0 ? { __status: 500 } : { message: { role: "assistant", content: VALID } }) });
    const s = await run([4]);
    const d = s.decisions!;
    expect([d.valid, d.invalid]).toEqual([99, 1]);
    expect(d.per_call[0]!.class).toBe("invalid");
    expect(d.per_call[0]!.reason).toContain("HTTP 500");
  });
});

describe("measurement 5 (edit apply rate)", () => {
  const edits = loadEdits();
  const editFor = (req: any) => edits.find((e) => (req.messages[0].content as string).includes(e.before))!;
  const isSearchReplace = (req: any) => (req.messages[0].content as string).includes("<<<<<<< SEARCH");
  const block = (search: string, replace: string) => `<<<<<<< SEARCH\n${search}\n=======\n${replace}\n>>>>>>> REPLACE`;
  /** The block that turns the whole before file into the expected after file. */
  const correctBlock = (e: { before: string; after: string }) => block(e.before.replace(/\n$/, ""), e.after.replace(/\n$/, ""));
  const reply = (content: string) => ({ message: { role: "assistant", content } });

  test("20 stored edits are loaded from disk, each with before, after and instruction, and none is a no-op", () => {
    expect(edits.length).toBe(20);
    expect(new Set(edits.map((e) => e.id)).size).toBe(20);
    for (const e of edits) {
      expect(e.before.length).toBeGreaterThan(0);
      expect(e.instruction.length).toBeGreaterThan(0);
      expect(e.after).not.toBe(e.before);
    }
  });

  test("40 chat calls, a scripted mix lands in the right bucket in each mode, counts sum to 20", async () => {
    fake.stop();
    // Search/replace, by edit index: 0-9 correct block, 10-12 whitespace-differing SEARCH (forgiving applier still
    // applies it), 13-15 block that applies but gives the wrong file, 16-17 SEARCH matches nothing, 18 no block, 19 correct.
    // Whole file: 0-11 correct (0-1 inside a code fence), 12-14 wrong content, 15 empty, 16-19 correct plus trailing blank lines.
    fake = startFakeOllama({
      chatReply: (req) => {
        const e = editFor(req);
        const k = edits.indexOf(e);
        if (isSearchReplace(req)) {
          if (k <= 9 || k === 19) return reply(correctBlock(e));
          if (k <= 12) {
            const indent = (t: string) => t.replace(/\n$/, "").split("\n").map((l) => (l.trim() === "" ? l : "    " + l)).join("\n");
            return reply(block(indent(e.before), indent(e.after)));
          }
          if (k <= 15) return reply(block(e.before.replace(/\n$/, ""), "// wrong\n" + e.after.replace(/\n$/, "")));
          if (k <= 17) return reply(block("this text is nowhere in the file at all", "x"));
          return reply("I would change the code, but here is only prose.");
        }
        if (k <= 1) return reply("```ts\n" + e.after + "```");
        if (k <= 11) return reply(e.after);
        if (k <= 14) return reply(e.before);
        if (k === 15) return reply("   \n");
        return reply(e.after + "\n\n");
      },
    });
    const s = await run([5]);
    const cs = chats();
    expect(cs.length).toBe(40);
    expect(cs.filter((c) => isSearchReplace(c.body)).length).toBe(20);
    for (const c of cs) {
      expect(c.body.think).toBe(false);
      expect(c.body.model).toBe(MODEL);
      expect(c.body.stream).toBe(false);
      expect(c.body.keep_alive).toBe(-1);
      expect(c.body.options.num_ctx).toBe(STUDY_NUM_CTX);
      expect(c.body.options.num_predict).toBeGreaterThanOrEqual(2048);
      expect(c.body.format).toBeUndefined();
      expect(c.body.messages[0].content).toContain(editFor(c.body).instruction);
    }
    const sr = s.edits!.search_replace;
    const wf = s.edits!.whole_file;
    expect(sr).toEqual({ applied_and_correct: 14, applied_but_wrong: 3, failed_to_apply: 3 });
    expect(wf).toEqual({ applied_and_correct: 12 + 4, applied_but_wrong: 3, failed_to_apply: 1 });
    for (const m of [sr, wf]) expect(m.applied_and_correct + m.applied_but_wrong + m.failed_to_apply).toBe(20);
    const per = s.edits!.per_edit;
    expect(per.length).toBe(40);
    const scoreOf = (id: string, mode: string) => per.find((p) => p.id === id && p.mode === mode)!;
    expect(scoreOf(edits[11]!.id, "search_replace").score).toBe("applied_and_correct");
    expect(scoreOf(edits[14]!.id, "search_replace").score).toBe("applied_but_wrong");
    expect(scoreOf(edits[16]!.id, "search_replace").score).toBe("failed_to_apply");
    expect(scoreOf(edits[16]!.id, "search_replace").reason).toBeTruthy();
    expect(scoreOf(edits[18]!.id, "search_replace").reason).toContain("no search/replace block");
    expect(scoreOf(edits[15]!.id, "whole_file").score).toBe("failed_to_apply");
    expect(scoreOf(edits[13]!.id, "whole_file").score).toBe("applied_but_wrong");
    expect(per.every((p) => typeof p.wall_ms === "number")).toBe(true);
    expect(readdirSync(join(outDir, "raw")).filter((f) => f.includes("edit-")).length).toBe(40);
    expect(s.errors).toEqual([]);
  });

  test("a failed HTTP call is failed_to_apply with the error as reason", async () => {
    fake.stop();
    fake = startFakeOllama({ chatReply: () => ({ __status: 500 }) });
    const s = await run([5]);
    expect(s.edits!.search_replace.failed_to_apply).toBe(20);
    expect(s.edits!.whole_file.failed_to_apply).toBe(20);
    expect(s.edits!.per_edit[0]!.reason).toContain("HTTP 500");
  });

  test("parseSearchReplaceBlocks reads several blocks, CRLF and empty replacements", () => {
    const text = "intro\n<<<<<<< SEARCH\na\nb\n=======\nc\n>>>>>>> REPLACE\nmid\n<<<<<<< SEARCH\r\nx\r\n=======\r\n>>>>>>> REPLACE\n";
    expect(parseSearchReplaceBlocks(text)).toEqual([
      { search: "a\nb", replace: "c" },
      { search: "x", replace: "" },
    ]);
    expect(parseSearchReplaceBlocks("nothing here")).toEqual([]);
  });

  test("stripCodeFence removes one surrounding fence only", () => {
    expect(stripCodeFence("```ts\nconst a = 1;\n```")).toBe("const a = 1;\n");
    expect(stripCodeFence("const a = 1;\n")).toBe("const a = 1;\n");
    expect(stripCodeFence("```\n```inner```\n```\n")).toBe("```inner```\n");
  });

  test("scoreEdit normalises line endings and end-of-file whitespace only", () => {
    expect(scoreEdit("a\nb\n", "a\r\nb\r\n\n\n").score).toBe("applied_and_correct");
    expect(scoreEdit("a\nb\n", "a\nb  \n").score).toBe("applied_and_correct");
    expect(scoreEdit("a\nb\n", "a \nb\n").score).toBe("applied_but_wrong");
    expect(scoreEdit("a\nb\n", "a\nc\n").score).toBe("applied_but_wrong");
  });
});

describe("CLI", () => {
  test("spawned against the fake exits 0 and writes summary.json", async () => {
    const p = Bun.spawn(
      ["bun", "run", join(import.meta.dir, "timing-study.ts"), "--model", MODEL, "--out-dir", outDir, "--ollama", fake.url, "--measure", "3"],
      { stdout: "pipe", stderr: "pipe" },
    );
    expect(await p.exited).toBe(0);
    expect(existsSync(join(outDir, "summary.json"))).toBe(true);
  });
  test("an MLX tag exits 2", async () => {
    const p = Bun.spawn(
      ["bun", "run", join(import.meta.dir, "timing-study.ts"), "--model", "m:mlx", "--out-dir", outDir, "--ollama", fake.url],
      { stdout: "pipe", stderr: "pipe" },
    );
    expect(await p.exited).toBe(2);
    expect(chats().length).toBe(0);
  });
});
