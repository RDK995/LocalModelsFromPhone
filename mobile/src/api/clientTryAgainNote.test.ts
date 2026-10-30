import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "./client";

const BASE_URL = "http://localhost:7789";

async function bodyOf(call: (c: APIClient) => Promise<unknown>): Promise<unknown> {
  let body: unknown;
  const fetchMock = mock(async (_url: string, init?: RequestInit) => {
    body = init?.body === undefined ? undefined : JSON.parse(init.body as string);
    return new Response(JSON.stringify({ id: "f1", state: "paused" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
  client.setToken("tok");
  await call(client);
  return body;
}

describe("M63z-AC3: tryAgainFeature note (FR128)", () => {
  it("M63z-AC3: POSTs the typed note", async () => {
    expect(await bodyOf((c) => c.tryAgainFeature("f1", "use the blue button"))).toEqual({
      note: "use the blue button",
    });
  });
  it("M63z-AC3: sends the trimmed note", async () => {
    expect(await bodyOf((c) => c.tryAgainFeature("f1", "  blue  "))).toEqual({ note: "blue" });
  });
  it("M63z-AC3: whitespace-only note or no note POSTs {}", async () => {
    expect(await bodyOf((c) => c.tryAgainFeature("f1", "  "))).toEqual({});
    expect(await bodyOf((c) => c.tryAgainFeature("f1"))).toEqual({});
  });
});
