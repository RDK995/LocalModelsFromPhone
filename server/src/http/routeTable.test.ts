import { describe, it, expect } from "bun:test";
import { buildRoutes, setValidToken, createServer, type OllamaStateClient } from "./server";
import type {
  OllamaChatRequest,
  OllamaChatResponse,
  OllamaTagsResponse,
  OllamaPsResponse,
} from "../ollama/client";

type ChatImpl = (
  request: OllamaChatRequest,
  signal?: AbortSignal
) => AsyncGenerator<OllamaChatResponse, void, unknown>;

/**
 * Fake Ollama client for route table testing
 */
class FakeOllamaClient implements OllamaStateClient {
  showCapabilities: string[] = ["completion"];

  constructor(
    private chatImpl: ChatImpl,
    private tagsResponse: OllamaTagsResponse = { models: [] },
    private psResponse: OllamaPsResponse = { models: [] }
  ) {}

  async tags(): Promise<OllamaTagsResponse> {
    return this.tagsResponse;
  }

  async ps(): Promise<OllamaPsResponse> {
    return this.psResponse;
  }

  async show(_name: string): Promise<{ capabilities?: string[] }> {
    return { capabilities: this.showCapabilities };
  }

  async load(_name: string): Promise<void> {}

  async unload(_name: string): Promise<void> {}

  chat(
    _request: OllamaChatRequest,
    _signal?: AbortSignal
  ): AsyncGenerator<OllamaChatResponse, void, unknown> {
    return this.chatImpl(_request, _signal);
  }
}

describe("Route Table (FR53)", () => {
  it("buildRoutes exports the exact seven pre-coding-mode routes", () => {
    const client = new FakeOllamaClient(async function* () {});
    const routes = buildRoutes({
      genManager: undefined as any,
      modelManager: undefined as any,
      ollama: client,
      icon: undefined,
      researchModel: "qwen3.5:35b-a3b",
      keepAliveMs: 15000,
      codingModels: { models: [], suggested: null },
    });

    const routeSignatures = routes
      .map((r) => `${r.method} ${r.path}`)
      .sort();

    const expectedRoutes = [
      "GET /v1/icon",
      "GET /v1/state",
      "POST /v1/models/load",
      "POST /v1/models/unload",
      "POST /v1/chat",
      "GET /v1/generations/{id}/events",
      "POST /v1/generations/{id}/cancel",
    ].sort();

    expect(routeSignatures).toEqual(expectedRoutes);
  });

  it("server returns 404 for non-existent routes like /v1/files and /v1/exec with valid bearer token", async () => {
    const client = new FakeOllamaClient(async function* () {});
    const testToken = "test-token";
    setValidToken(testToken);
    const server = createServer({ ollama: client, port: 0 });

    try {
      const port = server.port as number;
      // Test GET /v1/files returns 404
      const getFilesResponse = await fetch(
        `http://127.0.0.1:${port}/v1/files`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${testToken}`,
          },
        }
      );
      expect(getFilesResponse.status).toBe(404);

      // Test POST /v1/exec returns 404
      const postExecResponse = await fetch(
        `http://127.0.0.1:${port}/v1/exec`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${testToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );
      expect(postExecResponse.status).toBe(404);
    } finally {
      server.stop();
    }
  });
});
