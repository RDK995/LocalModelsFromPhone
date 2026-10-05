import { describe, it, expect } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { readCodingModelsConfig, type CodingModelsConfig } from "../codingModels";

const NAMES = ["qwen3-coder:30b", "devstral:24b", "other-model"];

function fakeOllama(names: string[]): OllamaStateClient {
  return {
    tags: async () => ({
      models: names.map((name) => ({ name, modified_at: "", size: 5, digest: "d" })),
    }),
    ps: async () => ({ models: [] }),
    show: async () => ({ capabilities: ["completion", "tools"] }),
    load: async () => {},
    unload: async () => {},
    chat: async function* () {},
  } as unknown as OllamaStateClient;
}

interface StateModel {
  name: string;
  size_bytes: number;
  tools: boolean;
  coding: boolean;
  coding_suggested: boolean;
}

async function modelsFor(
  names: string[],
  codingModels?: CodingModelsConfig
): Promise<StateModel[]> {
  setValidToken("t");
  const server = createServer({
    ollama: fakeOllama(names),
    port: 0,
    ...(codingModels ? { codingModels } : {}),
  });
  try {
    const res = await fetch(`http://127.0.0.1:${server.port}/v1/state`, {
      headers: { Authorization: "Bearer t" },
    });
    expect(res.status).toBe(200);
    return ((await res.json()) as { models: StateModel[] }).models;
  } finally {
    server.stop(true);
  }
}

const flags = (models: StateModel[]) =>
  Object.fromEntries(models.map((m) => [m.name, [m.coding, m.coding_suggested]]));

describe("GET /v1/state coding flags (M25-AC1)", () => {
  it("marks the default two and suggests only qwen3-coder:30b", async () => {
    const models = await modelsFor(NAMES);
    expect(flags(models)).toEqual({
      "qwen3-coder:30b": [true, true],
      "devstral:24b": [true, false],
      "other-model": [false, false],
    });
    const other = models.find((m) => m.name === "other-model")!;
    expect(other.size_bytes).toBe(5);
    expect(other.tools).toBe(true);
  });

  it("never reports a listed model that is not installed", async () => {
    const models = await modelsFor(["devstral:24b", "other-model"]);
    expect(models.map((m) => m.name).sort()).toEqual(["devstral:24b", "other-model"]);
  });

  it("follows a config passed to createServer", async () => {
    const models = await modelsFor(NAMES, { models: ["other-model"], suggested: null });
    expect(flags(models)).toEqual({
      "qwen3-coder:30b": [false, false],
      "devstral:24b": [false, false],
      "other-model": [true, false],
    });
  });

  it("follows a config read from a file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "coding-models-"));
    try {
      const file = join(dir, "c.json");
      writeFileSync(file, '{"models":["devstral:24b","other-model"],"suggested":"other-model"}');
      const models = await modelsFor(NAMES, readCodingModelsConfig(file));
      expect(flags(models)).toEqual({
        "qwen3-coder:30b": [false, false],
        "devstral:24b": [true, false],
        "other-model": [true, true],
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
