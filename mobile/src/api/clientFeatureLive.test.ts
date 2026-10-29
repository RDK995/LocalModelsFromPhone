/** M63t-AC2: the phone client's feature live and commentary calls. */
import { describe, it, expect } from "bun:test";
import { APIClient } from "./client";

describe("APIClient feature live and commentary (M63t-AC2)", () => {
  const run = async (call: (c: APIClient) => Promise<unknown>, reply: unknown) => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchMock = async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(reply), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new APIClient("http://localhost:7789", fetchMock as unknown as typeof fetch);
    client.setToken("tok");
    return { calls, result: await call(client) };
  };

  it("getFeatureLive GETs /v1/features/<id>/live and returns the body", async () => {
    const body = { feature_id: "a b", kind: "call", step: "plan", thinking: "hm", words: "ok" };
    const { calls, result } = await run((c) => c.getFeatureLive("a b"), body);
    expect(result).toEqual(body);
    expect(calls[0].url).toBe("http://localhost:7789/v1/features/a%20b/live");
    expect(calls[0].init.method).toBe("GET");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("getFeatureCommentary GETs /v1/features/<id>/commentary and returns the body", async () => {
    const body = { feature_id: "f1", lines: ["newer", "older"] };
    const { calls, result } = await run((c) => c.getFeatureCommentary("f1"), body);
    expect(result).toEqual(body);
    expect(calls[0].url).toBe("http://localhost:7789/v1/features/f1/commentary");
    expect(calls[0].init.method).toBe("GET");
  });
});
