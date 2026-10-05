import { describe, it, expect } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import {
  DEFAULT_CODING_MODELS,
  parseCodingModelsConfig,
  readCodingModelsConfig,
} from "./codingModels";

describe("parseCodingModelsConfig", () => {
  it("parses models and suggested", () => {
    expect(parseCodingModelsConfig('{"models":["a"," b "],"suggested":"b"}')).toEqual({
      models: ["a", "b"],
      suggested: "b",
    });
  });

  it("treats an absent or null suggested as null", () => {
    expect(parseCodingModelsConfig('{"models":["a"]}').suggested).toBeNull();
    expect(parseCodingModelsConfig('{"models":["a"],"suggested":null}').suggested).toBeNull();
  });

  it("throws when suggested is not in models", () => {
    expect(() => parseCodingModelsConfig('{"models":["a"],"suggested":"z"}')).toThrow(/suggested/);
  });

  it("throws when models is not an array of non-empty strings", () => {
    expect(() => parseCodingModelsConfig('{"models":"a"}')).toThrow(/models/);
    expect(() => parseCodingModelsConfig('{"models":["a",""]}')).toThrow(/models/);
    expect(() => parseCodingModelsConfig('{"models":["a",3]}')).toThrow(/models/);
    expect(() => parseCodingModelsConfig("[]")).toThrow();
  });

  it("throws on malformed JSON", () => {
    expect(() => parseCodingModelsConfig("{nope")).toThrow(/JSON/);
  });
});

describe("readCodingModelsConfig", () => {
  it("returns the defaults when the file is missing", () => {
    const dir = mkdtempSync(join(tmpdir(), "coding-models-"));
    try {
      expect(readCodingModelsConfig(join(dir, "absent.json"))).toEqual(DEFAULT_CODING_MODELS);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reads a different list from a file and throws on an invalid one", () => {
    const dir = mkdtempSync(join(tmpdir(), "coding-models-"));
    try {
      const file = join(dir, "c.json");
      writeFileSync(file, '{"models":["x:1b"],"suggested":"x:1b"}');
      expect(readCodingModelsConfig(file)).toEqual({ models: ["x:1b"], suggested: "x:1b" });
      writeFileSync(file, "{bad");
      expect(() => readCodingModelsConfig(file)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
