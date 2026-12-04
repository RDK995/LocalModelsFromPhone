import { describe, it, expect } from "bun:test";
import { cleanReport, runResearch, type ResearchEvent, type ResearchWebTools } from "./research";
import type { OllamaChatClient } from "./manager";
import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";
import type { WebEvent } from "../web/tools";

// FR264: footnote-style source numbers [^n^] / [^n] work like [n] in cleanReport.

const read = (...n: number[]) => new Set(n);

describe("cleanReport footnote-style citations (FR264)", () => {
  it("keeps a read [^2^] as plain [2] and removes an unread [^7^]", () => {
    expect(cleanReport("A fact[^2^] and another[^7^].", read(2))).toBe("A fact[2] and another.");
  });

  it("handles the [^n] form without a closing caret", () => {
    expect(cleanReport("Read[^2] unread[^7].", read(2))).toBe("Read[2] unread.");
  });

  it("keeps only read numbers of a grouped [^1, 3^] as plain [n]", () => {
    expect(cleanReport("Group[^1, 3^] end.", read(1))).toBe("Group[1] end.");
    expect(cleanReport("Group[^1, 3^] end.", read(1, 3))).toBe("Group[1][3] end.");
    expect(cleanReport("Group[^4, 5^] end.", read(1))).toBe("Group end.");
  });

  it("keeps only read numbers of a range [^1-3^] and [^1–3^] as plain [n]", () => {
    expect(cleanReport("Range[^1-3^] end.", read(1, 3))).toBe("Range[1][3] end.");
    expect(cleanReport("Range[^1–3^] end.", read(2))).toBe("Range[2] end.");
    expect(cleanReport("Range[^1-3] end.", read(2))).toBe("Range[2] end.");
  });

  it("leaves 2^10 alone", () => {
    expect(cleanReport("Compute 2^10 now [1].", read(1))).toBe("Compute 2^10 now [1].");
  });

  it("leaves a caret footnote inside inline code and fenced code alone", () => {
    expect(cleanReport("Use `[^2^]` here.", read(2))).toBe("Use `[^2^]` here.");
    expect(cleanReport("Use `[^7^]` here.", read(2))).toBe("Use `[^7^]` here.");
    expect(cleanReport("```\nx[^2^]\ny[^7^]\n```", read(2))).toBe("```\nx[^2^]\ny[^7^]\n```");
  });

  it("turns a markdown link [^1^](url) into [1] when read, and removes it otherwise (FR265)", () => {
    expect(cleanReport("See [^1^](#anchor) now.", read(1))).toBe("See [1] now.");
    expect(cleanReport("See [^1^](#anchor) now.", read())).toBe("See now.");
  });

  it("handles [^n](url), grouped and range link forms (FR265)", () => {
    expect(cleanReport("A[^2](https://x) B[^7](https://y).", read(2))).toBe("A[2] B.");
    expect(cleanReport("G[^1, 3^](https://x) end.", read(1))).toBe("G[1] end.");
    expect(cleanReport("R[^1-3^](https://x) end.", read(1, 3))).toBe("R[1][3] end.");
    expect(cleanReport("R[^4-5^](https://x) end.", read(1))).toBe("R end.");
  });

  it("leaves [1](url), [docs](url), 2^10 and code with a link form as today (FR265)", () => {
    expect(cleanReport("See [1](https://x) and [docs](https://y).", read(1))).toBe("See 1 and docs.");
    expect(cleanReport("Compute 2^10 now.", read())).toBe("Compute 2^10 now.");
    expect(cleanReport("Use `[^1^](https://x)` here.", read(1))).toBe("Use `[^1^](https://x)` here.");
    expect(cleanReport("```\n[^1^](https://x)\n```", read(1))).toBe("```\n[^1^](https://x)\n```");
  });

  it("still treats [n], [n, m] and ranges as before", () => {
    expect(cleanReport("A [1] B [9] C [1, 9] D [1-3] E [7, 9].", read(1, 2))).toBe("A [1] B C [1] D [1][2] E.");
  });
});

function chunk(content: string, done: boolean): OllamaChatResponse {
  return {
    model: "test",
    created_at: "",
    message: { role: "assistant", content },
    done,
    total_duration: 0,
    load_duration: 0,
    prompt_eval_count: 0,
    prompt_eval_duration: 0,
    eval_count: 5,
    eval_duration: 500_000_000,
  };
}

function reply(req: OllamaChatRequest, report: string): string {
  const keys = Object.keys(((req.format as any)?.properties ?? {}) as Record<string, unknown>);
  const all = req.messages.map((m) => m.content).join("\n");
  if (keys.includes("brief")) return JSON.stringify({ brief: "Research brief" });
  if (keys.includes("sub_questions")) return JSON.stringify({ sub_questions: ["sq one"] });
  if (keys.includes("queries")) return JSON.stringify({ queries: ["qa", "qb"] });
  if (keys.includes("pages")) return JSON.stringify({ pages: [1, 2] });
  if (keys.includes("notes")) {
    const m = all.match(/Fact sentence for (\S+?)\./);
    const url = m ? m[1] : "none";
    return JSON.stringify({ notes: [{ quote: `Fact sentence for ${url}`, claim: `claim about ${url}` }] });
  }
  if (keys.includes("enough")) return JSON.stringify({ enough: true });
  if (keys.includes("report")) return JSON.stringify({ report });
  throw new Error("unknown step");
}

describe("runResearch footnote-style citations (FR264)", () => {
  it("keeps [^2^] for a page read in the run as [2] and removes [^7^]", async () => {
    const report = "Cats purr[^2^] and sleep[^7^].";
    const client: OllamaChatClient = {
      async *chat(req) {
        const content = reply(req, report);
        yield chunk(content.slice(0, Math.floor(content.length / 2)), false);
        yield chunk(content.slice(Math.floor(content.length / 2)), false);
        yield chunk("", true);
      },
    };
    let id = 0;
    const webTools: ResearchWebTools = {
      async search(query) {
        const slug = query.replace(/[^a-z0-9]+/g, "-");
        const results = [1, 2, 3].map((i) => ({ title: `T ${query} ${i}`, url: `https://${slug}.example/${i}`, snippet: `s ${i}` }));
        return { results, events: [] as WebEvent[] };
      },
      async read(url, _signal, numberPage) {
        const step_id = `r${++id}`;
        const n = numberPage(url);
        const events: WebEvent[] = [
          { type: "step", data: { step_id, kind: "read", status: "done", url } },
          { type: "source", data: { title: `Title ${url}`, url, n } },
        ];
        return { page: { n, title: `Title ${url}`, url, text: `Fact sentence for ${url}. More words.`, truncated: false }, events };
      },
    };
    const events: ResearchEvent[] = [];
    for await (const e of runResearch({
      model: "test",
      question: "Tell me about cats",
      client,
      webTools,
      signal: new AbortController().signal,
      settings: { noteMinWords: 0, noteMinRelevance: -1, subQuestionCount: 1, minSearches: 2, maxSearches: 2, pagesPerSubQuestion: 2 },
    })) {
      events.push(e);
    }
    const text = events.filter((e) => e.type === "content").map((e) => JSON.parse(e.data).text).join("");
    expect(text).toBe("Cats purr[2] and sleep.");
  });

  it("keeps [^2^](https://x) for a page read as [2] and removes [^7^](https://y) (FR265)", async () => {
    const report = "Cats purr[^2^](https://x) and sleep[^7^](https://y).";
    const client: OllamaChatClient = {
      async *chat(req) {
        const content = reply(req, report);
        yield chunk(content, false);
        yield chunk("", true);
      },
    };
    let id = 0;
    const webTools: ResearchWebTools = {
      async search(query) {
        const slug = query.replace(/[^a-z0-9]+/g, "-");
        const results = [1, 2, 3].map((i) => ({ title: `T ${query} ${i}`, url: `https://${slug}.example/${i}`, snippet: `s ${i}` }));
        return { results, events: [] as WebEvent[] };
      },
      async read(url, _signal, numberPage) {
        const step_id = `r${++id}`;
        const n = numberPage(url);
        const events: WebEvent[] = [
          { type: "step", data: { step_id, kind: "read", status: "done", url } },
          { type: "source", data: { title: `Title ${url}`, url, n } },
        ];
        return { page: { n, title: `Title ${url}`, url, text: `Fact sentence for ${url}. More words.`, truncated: false }, events };
      },
    };
    const events: ResearchEvent[] = [];
    for await (const e of runResearch({
      model: "test",
      question: "Tell me about cats",
      client,
      webTools,
      signal: new AbortController().signal,
      settings: { noteMinWords: 0, noteMinRelevance: -1, subQuestionCount: 1, minSearches: 2, maxSearches: 2, pagesPerSubQuestion: 2 },
    })) {
      events.push(e);
    }
    const text = events.filter((e) => e.type === "content").map((e) => JSON.parse(e.data).text).join("");
    expect(text).toBe("Cats purr[2] and sleep.");
  });
});
