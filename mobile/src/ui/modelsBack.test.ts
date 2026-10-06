import { describe, it, expect } from "bun:test";
import type { FlipOutcome } from "./modeFlipRestore";
import { flipCompleted } from "./modeSwitchTap";
import { nativeBack, stackAfterFlip } from "./modelsBack";
import type { StackRoute } from "./modelsBack";

const completed: FlipOutcome[] = [
  { kind: "entered_coding" },
  { kind: "restored", model: "m" },
  { kind: "already_resident" },
  { kind: "left_as_is", message: "x" },
  { kind: "swap_failed", message: "x" },
];

const route = (name: string, key = `${name}-1`): StackRoute => ({ name, key });
const models = route("models");

/** What models.tsx does: reset to stackAfterFlip only when a flip completed, else leave the stack untouched. */
function afterOutcome(routes: StackRoute[], outcome: FlipOutcome): StackRoute[] {
  return flipCompleted(outcome) ? stackAfterFlip(routes) : routes;
}

// Both the header back button and the edge swipe are the same native pop.
const nativeBacks: Array<[string, (r: StackRoute[]) => StackRoute[]]> = [
  ["header back button", nativeBack],
  ["edge swipe", nativeBack],
];

describe("stackAfterFlip", () => {
  it("M27e-AC1: keeps the models route object (same key, no remount) on top", () => {
    const result = stackAfterFlip([route("conversations"), route("chat"), models]);
    expect(result[result.length - 1]).toBe(models);
  });

  it("M27e-AC1: drops an other-mode chat between conversations and models", () => {
    const result = stackAfterFlip([route("conversations"), route("chat"), models]);
    expect(result.map((r) => r.name)).toEqual(["conversations", "models"]);
  });

  it("M27e-AC1: keeps routes beneath the nearest conversations", () => {
    const index = route("index");
    const conv = route("conversations");
    const result = stackAfterFlip([index, conv, route("chat"), models]);
    expect(result).toEqual([index, conv, models]);
  });

  it("M27e-AC1: with no conversations beneath, drops chat and inserts a fresh one", () => {
    const result = stackAfterFlip([route("index"), route("chat"), models]);
    expect(result.map((r) => r.name)).toEqual(["index", "conversations", "models"]);
    expect(result[1]).toEqual({ name: "conversations" });
    expect(result[2]).toBe(models);
  });

  it("M27e-AC1: [index, models] gets a fresh conversations directly beneath models", () => {
    const result = stackAfterFlip([route("index"), models]);
    expect(result.map((r) => r.name)).toEqual(["index", "conversations", "models"]);
  });
});

describe("native back after a flip", () => {
  for (const [label, back] of nativeBacks) {
    describe(label, () => {
      for (const outcome of completed) {
        it(`M27e-AC1: ${outcome.kind} with an other-mode chat beneath lands on conversations, chat never shown`, () => {
          const stack = afterOutcome([route("conversations"), route("chat"), models], outcome);
          const remaining = back(stack);
          expect(remaining[remaining.length - 1].name).toBe("conversations");
          expect(remaining.some((r) => r.name === "chat")).toBe(false);
        });
      }

      it("M27e-AC1: flip back to chat mode with a coding chat beneath lands on conversations", () => {
        const stack = afterOutcome(
          [route("conversations"), route("chat"), models],
          { kind: "restored", model: "m" }
        );
        const remaining = back(stack);
        expect(remaining[remaining.length - 1].name).toBe("conversations");
        expect(remaining.some((r) => r.name === "chat")).toBe(false);
      });

      it("M27e-AC1: [conversations, models] lands on conversations", () => {
        const stack = afterOutcome([route("conversations"), models], { kind: "entered_coding" });
        const remaining = back(stack);
        expect(remaining[remaining.length - 1].name).toBe("conversations");
      });

      it("M27e-AC1: with no conversations beneath, a fresh conversations is shown and chat is gone", () => {
        for (const beneath of [[route("index"), route("chat")], [route("index")]]) {
          const stack = afterOutcome([...beneath, models], { kind: "entered_coding" });
          const remaining = back(stack);
          expect(remaining[remaining.length - 1].name).toBe("conversations");
          expect(remaining.some((r) => r.name === "chat")).toBe(false);
        }
      });

      it("M27e-AC1: with no flip, back shows the screen beneath as today", () => {
        const chat = route("chat");
        const stack = [route("conversations"), chat, models];
        const remaining = back(stack);
        expect(remaining[remaining.length - 1]).toBe(chat);
      });

      it("M27e-AC1: a cancelled flip-back leaves the stack untouched and back shows the chat beneath", () => {
        const chat = route("chat");
        const stack = [route("conversations"), chat, models];
        expect(flipCompleted({ kind: "cancelled" })).toBe(false);
        expect(afterOutcome(stack, { kind: "cancelled" })).toBe(stack);
        const remaining = back(afterOutcome(stack, { kind: "cancelled" }));
        expect(remaining[remaining.length - 1]).toBe(chat);
      });
    });
  }
});
