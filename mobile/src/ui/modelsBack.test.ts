import { describe, it, expect } from "bun:test";
import type { FlipOutcome } from "./modeFlipRestore";
import { createModelsVisit, resolveModelsBack } from "./modelsBack";
import type { StackScreen } from "./modelsBack";

const completed: FlipOutcome[] = [
  { kind: "entered_coding" },
  { kind: "restored", model: "m" },
  { kind: "already_resident" },
  { kind: "left_as_is", message: "x" },
  { kind: "swap_failed", message: "x" },
];

describe("createModelsVisit", () => {
  it("M27d-AC2: with no flip, Back is the default back", () => {
    expect(createModelsVisit().takeBackTarget()).toBeNull();
  });

  it("M27d-AC2: every completed flip sends Back to the conversation list, once", () => {
    for (const outcome of completed) {
      const visit = createModelsVisit();
      visit.noteFlip(outcome);
      expect(visit.takeBackTarget()).toBe("/conversations");
      expect(visit.takeBackTarget()).toBeNull();
    }
  });

  it("M27d-AC2: a cancelled flip-back does not count", () => {
    const visit = createModelsVisit();
    visit.noteFlip({ kind: "cancelled" });
    expect(visit.takeBackTarget()).toBeNull();
  });

  it("M27d-AC2: a cancelled flip after a completed one keeps the redirect", () => {
    const visit = createModelsVisit();
    visit.noteFlip({ kind: "entered_coding" });
    visit.noteFlip({ kind: "cancelled" });
    expect(visit.takeBackTarget()).toBe("/conversations");
  });
});

describe("resolveModelsBack", () => {
  const beneathChatOfOtherMode: StackScreen[] = [
    { route: "/conversations", mode: "chat" },
    { route: "/chat", mode: "chat" },
  ];

  it("M27d-AC2: after a flip into coding, the other-mode chat beneath is never shown or focused", () => {
    const plan = createModelsVisit();
    plan.noteFlip({ kind: "entered_coding" });
    const result = resolveModelsBack(beneathChatOfOtherMode, plan.takeBackTarget());
    expect(result.visible).toEqual({ route: "/conversations", mode: "chat" });
    expect(result.focused).toEqual([{ route: "/conversations", mode: "chat" }]);
    expect(result.focused.some((s) => s.route === "/chat")).toBe(false);
  });

  it("M27d-AC2: after a flip back to chat, a coding chat beneath is never shown", () => {
    const stack: StackScreen[] = [
      { route: "/conversations", mode: "coding" },
      { route: "/chat", mode: "coding" },
    ];
    const plan = createModelsVisit();
    plan.noteFlip({ kind: "restored", model: "m" });
    const result = resolveModelsBack(stack, plan.takeBackTarget());
    expect(result.visible.route).toBe("/conversations");
    expect(result.focused.map((s) => s.route)).toEqual(["/conversations"]);
  });

  it("M27d-AC2: with no conversation list beneath, a fresh one is shown", () => {
    const plan = createModelsVisit();
    plan.noteFlip({ kind: "entered_coding" });
    const result = resolveModelsBack([{ route: "/chat", mode: "chat" }], plan.takeBackTarget());
    expect(result.visible).toEqual({ route: "/conversations", mode: null });
    expect(result.focused.some((s) => s.route === "/chat")).toBe(false);
  });

  it("M27d-AC2: with no flip, Back behaves as today (the screen beneath)", () => {
    const result = resolveModelsBack(beneathChatOfOtherMode, createModelsVisit().takeBackTarget());
    expect(result.visible).toEqual({ route: "/chat", mode: "chat" });
    expect(result.focused).toEqual([{ route: "/chat", mode: "chat" }]);
  });
});
