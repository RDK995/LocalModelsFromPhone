import { describe, it, expect } from "bun:test";
import type { FeatureState, FeatureView } from "@shared/api";
import {
  createFeaturePoller,
  featureNotice,
  featureStateLabel,
  sendFeatureAnswer,
  sendFeatureEnough,
  waitingQuestion,
} from "./featureScreen";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "waiting_for_you",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const Q = (answer?: string) => ({
  question: "Which?",
  options: [
    { label: "A", suggested: true },
    { label: "B", suggested: false },
  ],
  ...(answer !== undefined ? { answer } : {}),
});

describe("M61-AC3: featureStateLabel", () => {
  it("has words for every state", () => {
    const want: Record<FeatureState, string> = {
      asking: "Asking questions",
      waiting_for_you: "Waiting for you",
      planning: "Planning",
      waiting_for_plan_approval: "Waiting for plan approval",
      running: "Running",
      paused: "Paused",
      done: "Done",
      stopped: "Stopped",
      not_agreed: "Not agreed",
    };
    for (const [state, label] of Object.entries(want)) {
      expect(featureStateLabel(feat({ state: state as FeatureState }))).toBe(label);
    }
  });
  it("shows job n of m while running", () => {
    expect(featureStateLabel(feat({ state: "running", progress: "job 2 of 3" }))).toBe("Running, job 2 of 3");
  });
});

describe("M61-AC3: waitingQuestion", () => {
  it("is the last unanswered question while waiting_for_you, with suggested flags", () => {
    const w = waitingQuestion(feat({ questions: [Q("A"), Q()] }));
    expect(w).toEqual({
      question: "Which?",
      options: [
        { label: "A", suggested: true },
        { label: "B", suggested: false },
      ],
    });
  });
  it("is null in other states or when all are answered", () => {
    expect(waitingQuestion(feat({ state: "asking", questions: [Q()] }))).toBeNull();
    expect(waitingQuestion(feat({ questions: [Q("A")] }))).toBeNull();
    expect(waitingQuestion(feat({ questions: [] }))).toBeNull();
    expect(waitingQuestion(feat({}))).toBeNull();
  });
});

describe("M61-AC4: featureNotice", () => {
  it("says the Mac is busy", () => {
    expect(featureNotice(feat({ state: "planning", waiting_for_mac: true }))).toBe(
      "Waiting for the Mac: a job is running."
    );
  });
  it("says paused with and without a reason", () => {
    expect(featureNotice(feat({ state: "paused", pause_reason: "job stuck" }))).toBe("Paused: job stuck");
    expect(featureNotice(feat({ state: "paused" }))).toBe("Paused.");
  });
  it("paused wins over waiting for the Mac", () => {
    expect(featureNotice(feat({ state: "paused", pause_reason: "x", waiting_for_mac: true }))).toBe("Paused: x");
  });
  it("is null otherwise", () => {
    expect(featureNotice(feat({ state: "running" }))).toBeNull();
  });
});

describe("M61-AC3: sending", () => {
  it("sends trimmed typed text and returns the server's feature", async () => {
    const calls: unknown[][] = [];
    const returned = feat({ state: "asking" });
    const client = { answerFeature: async (...a: unknown[]) => (calls.push(a), returned) };
    const r = await sendFeatureAnswer(client as never, "f1", "  my own  ");
    expect(r).toEqual({ ok: true, feature: returned });
    expect(calls).toEqual([["f1", "my own"]]);
    await sendFeatureAnswer(client as never, "f1", "B");
    expect(calls[1]).toEqual(["f1", "B"]);
  });
  it("refuses empty text without a call", async () => {
    let n = 0;
    const client = { answerFeature: async () => (n++, feat()) };
    const r = await sendFeatureAnswer(client as never, "f1", "   ");
    expect(r.ok).toBe(false);
    expect(n).toBe(0);
  });
  it("maps a thrown error to a message", async () => {
    const client = {
      answerFeature: async () => {
        throw new Error("boom");
      },
    };
    const r = await sendFeatureAnswer(client as never, "f1", "x");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message.length).toBeGreaterThan(0);
  });
  it("enough calls featureEnough once", async () => {
    let n = 0;
    const returned = feat({ state: "planning" });
    const client = { featureEnough: async (id: string) => (n++, id === "f1" ? returned : feat()) };
    const r = await sendFeatureEnough(client as never, "f1");
    expect(r).toEqual({ ok: true, feature: returned });
    expect(n).toBe(1);
  });
  it("enough maps a thrown error to a message", async () => {
    const client = {
      featureEnough: async () => {
        throw new Error("boom");
      },
    };
    expect((await sendFeatureEnough(client as never, "f1")).ok).toBe(false);
  });
});

describe("M61-AC4: createFeaturePoller", () => {
  it("reads at start, again after the interval, passes results on, and stops", async () => {
    const pending: Array<() => void> = [];
    const timers = {
      setTimeout: ((fn: () => void) => (pending.push(fn), pending.length)) as unknown as typeof setTimeout,
      clearTimeout: (() => {
        pending.length = 0;
      }) as unknown as typeof clearTimeout,
    };
    let calls = 0;
    const client = { getFeature: async (id: string) => (calls++, feat({ id })) };
    const seen: unknown[] = [];
    const p = createFeaturePoller(client, "f1", (r) => seen.push(r), { intervalMs: 10, timers });
    p.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toBe(1);
    expect(seen.length).toBe(1);
    expect((seen[0] as { ok: boolean }).ok).toBe(true);
    pending.shift()!();
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toBe(2);
    expect(seen.length).toBe(2);
    p.stop();
    pending.shift()?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toBe(2);
  });
});
