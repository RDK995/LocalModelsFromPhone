/**
 * Tests for the coding send gate (M26-AC3): determines whether a message can be
 * sent based on whether a coding-list model is resident.
 */

import { describe, it, expect } from "bun:test";
import { codingSendGate, NO_CODING_MODEL_LOADED_MESSAGE } from "./codingSendGate";
import type { StateResponse } from "@shared/api";

describe("codingSendGate", () => {
  const baseCodingState: Pick<StateResponse, "models" | "resident"> = {
    models: [
      { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
      { name: "llama3:70b", size_bytes: 1, tools: false },
    ],
    resident: null,
  };

  describe("chat mode", () => {
    it("always allows send when nothing resident", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [{ name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true }],
        resident: null,
      };
      const result = codingSendGate(state, "chat");
      expect(result).toEqual({ canSend: true, message: null });
    });

    it("always allows send when a coding model is resident", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [
          { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
        ],
        resident: { name: "qwen3-coder:30b", loaded_by_server: true },
      };
      const result = codingSendGate(state, "chat");
      expect(result).toEqual({ canSend: true, message: null });
    });

    it("always allows send when a non-coding model is resident", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [{ name: "llama3:70b", size_bytes: 1, tools: false }],
        resident: { name: "llama3:70b", loaded_by_server: true },
      };
      const result = codingSendGate(state, "chat");
      expect(result).toEqual({ canSend: true, message: null });
    });

    it("always allows send when state is null", () => {
      const result = codingSendGate(null, "chat");
      expect(result).toEqual({ canSend: true, message: null });
    });
  });

  describe("coding mode", () => {
    it("blocks send when nothing resident, with the message", () => {
      const result = codingSendGate(baseCodingState, "coding");
      expect(result).toEqual({
        canSend: false,
        message: NO_CODING_MODEL_LOADED_MESSAGE,
      });
    });

    it("blocks send when a non-coding model is resident, with the message", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [
          { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
          { name: "llama3:70b", size_bytes: 1, tools: false },
        ],
        resident: { name: "llama3:70b", loaded_by_server: true },
      };
      const result = codingSendGate(state, "coding");
      expect(result).toEqual({
        canSend: false,
        message: NO_CODING_MODEL_LOADED_MESSAGE,
      });
    });

    it("blocks send when state is null", () => {
      const result = codingSendGate(null, "coding");
      expect(result).toEqual({
        canSend: false,
        message: NO_CODING_MODEL_LOADED_MESSAGE,
      });
    });

    it("allows send when a coding-list model is resident", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [
          { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
          { name: "llama3:70b", size_bytes: 1, tools: false },
        ],
        resident: { name: "qwen3-coder:30b", loaded_by_server: true },
      };
      const result = codingSendGate(state, "coding");
      expect(result).toEqual({ canSend: true, message: null });
    });

    it("allows send when a different coding-list model is resident", () => {
      const state: Pick<StateResponse, "models" | "resident"> = {
        models: [
          { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
          { name: "devstral:24b", size_bytes: 1, tools: true, coding: true },
        ],
        resident: { name: "devstral:24b", loaded_by_server: true },
      };
      const result = codingSendGate(state, "coding");
      expect(result).toEqual({ canSend: true, message: null });
    });

    it("flips from blocked to sendable when resident changes to a coding model", () => {
      const codingModel = { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true };
      const models = [codingModel, { name: "llama3:70b", size_bytes: 1, tools: false }];

      // Initially blocked
      const blocked = codingSendGate({ models, resident: null }, "coding");
      expect(blocked.canSend).toBe(false);

      // Then sendable
      const sendable = codingSendGate(
        { models, resident: { name: "qwen3-coder:30b", loaded_by_server: true } },
        "coding"
      );
      expect(sendable.canSend).toBe(true);
      expect(sendable.message).toBe(null);
    });

    it("flips from sendable to blocked when resident changes to a non-coding model", () => {
      const models = [
        { name: "qwen3-coder:30b", size_bytes: 1, tools: true, coding: true },
        { name: "llama3:70b", size_bytes: 1, tools: false },
      ];

      // Initially sendable
      const sendable = codingSendGate(
        { models, resident: { name: "qwen3-coder:30b", loaded_by_server: true } },
        "coding"
      );
      expect(sendable.canSend).toBe(true);

      // Then blocked
      const blocked = codingSendGate(
        { models, resident: { name: "llama3:70b", loaded_by_server: true } },
        "coding"
      );
      expect(blocked.canSend).toBe(false);
      expect(blocked.message).toBe(NO_CODING_MODEL_LOADED_MESSAGE);
    });
  });
});
