/**
 * M25-AC3: the coding-mode Models list and its load flow.
 */

import { describe, it, expect } from "bun:test";
import { toCodingModelListView, toModelListView } from "./modelList";
import { loadModelRow } from "./modelActions";
import { ConfirmationRequiredError } from "@/api/client";
import type { StateResponse } from "@shared/api";

function state(models: StateResponse["models"]): StateResponse {
  return {
    models,
    resident: null,
    operation: { kind: "idle" },
    generation: null,
    deep_research_model: "qwen3.5:35b-a3b",
  };
}

const m = (name: string, extra: object = {}) => ({
  name,
  size_bytes: 4_700_000_000,
  tools: false,
  ...extra,
});

const fixture = state([
  m("chat-only"),
  m("coder-a", { coding: true }),
  m("coder-best", { coding: true, coding_suggested: true }),
  m("not-coding", { coding: false }),
]);

describe("toCodingModelListView", () => {
  it("lists only coding models, suggested first and labelled", () => {
    const view = toCodingModelListView(fixture);
    expect(view.rows.map((r) => r.name)).toEqual(["coder-best", "coder-a"]);
    expect(view.rows.map((r) => r.isSuggested)).toEqual([true, false]);
    expect(view.emptyMessage).toBeNull();
  });

  it("shows an empty message and no rows when none is marked", () => {
    const view = toCodingModelListView(state([m("a"), m("b", { coding: false })]));
    expect(view.rows).toEqual([]);
    expect(view.emptyMessage).toBe("No coding model is installed on the Mac.");
  });

  it("chat view still lists every installed model", () => {
    const view = toModelListView(fixture);
    expect(view.rows.map((r) => r.name)).toEqual([
      "chat-only",
      "coder-a",
      "coder-best",
      "not-coding",
    ]);
    expect(view.rows.every((r) => !r.isSuggested)).toBe(true);
  });
});

describe("loadModelRow", () => {
  it("asks to confirm, then loads the tapped coding model with confirm true", async () => {
    const row = toCodingModelListView(fixture).rows[1];
    const calls: [string, boolean][] = [];
    let asked = 0;
    await loadModelRow(row.name, {
      loadModel: async (name, confirm) => {
        calls.push([name, confirm]);
        if (!confirm) {
          throw new ConfirmationRequiredError("Are you sure?", [
            "reply_in_progress",
          ]);
        }
      },
      getState: async () => state([]),
      confirm: async () => {
        asked++;
        return true;
      },
      sleep: async () => {},
    });
    expect(asked).toBe(1);
    expect(calls).toEqual([
      ["coder-a", false],
      ["coder-a", true],
    ]);
  });
});
