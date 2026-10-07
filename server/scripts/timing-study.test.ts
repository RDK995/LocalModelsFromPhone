import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startFakeOllama, type FakeOllama } from "./fake-ollama";
import { runStudy, STUDY_NUM_CTX, ToolError } from "./timing-study";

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
    expect(chatIdx.length).toBe(6);
    for (const i of [0, 2, 4]) expect(seq[chatIdx[i]! - 1]!.path).toBe("/api/generate");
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
